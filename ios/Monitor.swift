import SwiftUI
import CoreBluetooth
import AVFoundation
import UIKit

struct Run: Identifiable, Codable {
    let id: UUID
    let start: Date
    let seconds, inside, measured: Int
    let low, high: Int
    var percent: Int { measured > 0 ? Int((100 * Double(inside) / Double(measured)).rounded()) : 0 }
    var summary: String {
        "EVÓ Live · Carrera · " + start.formatted() + "\n" + clock(seconds) +
        " · " + String(low) + "–" + String(high) + " lpm\nEn zona: " + clock(inside) +
        " de " + clock(measured) + " con señal" + (measured > 0 ? " (" + String(percent) + " %)" : "")
    }
}
func clock(_ n: Int) -> String { String(format: "%02d:%02d", n / 60, n % 60) }

final class Monitor: NSObject, ObservableObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    @Published var devices = [CBPeripheral]()
    @Published var state = "Activá HR Broadcast en WHOOP."
    @Published var bpm: Int?
    @Published var running = false
    @Published var paused = false
    @Published var demo = false
    @Published var zone = Zone(0, 0)
    @Published var history = [Run]()
    @Published var result: Run?
    @Published var audioError = ""
    @Published var demoBand = Band.inside
    @Published var voice = true
    @Published var linked = false
    @Published var searching = false
    private let hr = CBUUID(string: "180D"), measurement = CBUUID(string: "2A37")
    private var central: CBCentralManager?
    private var device: CBPeripheral?
    private var scanEnd: Timer?
    private let speaker = AVSpeechSynthesizer()
    private var player: AVAudioPlayer?
    private var lastSample: TimeInterval = 0
    private var start = Date()
    private var timer: Timer?
    private var now: TimeInterval { ProcessInfo.processInfo.systemUptime }
    private let file = URL.documentsDirectory.appending(path: "runs.json")

    override init() {
        super.init()
        if FileManager.default.fileExists(atPath: file.path) {
            do { history = try JSONDecoder().decode([Run].self, from: Data(contentsOf: file)) }
            catch { state = "No se pudo abrir el historial."; canSave = false }
        }
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.tick() }
    }
    private var canSave = true
    func scan() {
        guard !demo else { return }
        if central == nil { central = CBCentralManager(delegate: self, queue: .main); return }
        guard central?.state == .poweredOn else { state = "Revisá Bluetooth y el permiso de EVÓ en Ajustes."; return }
        devices = []; searching = true; state = "Buscando pulsómetros…"
        central?.scanForPeripherals(withServices: [hr])
        scanEnd?.invalidate()
        scanEnd = Timer.scheduledTimer(withTimeInterval: 14, repeats: false) { [weak self] _ in
            guard let self, self.searching else { return }
            self.stopScan()
            self.state = self.devices.isEmpty ? "Sin sensores. Revisá HR Broadcast y volvé a buscar." : "Elegí tu pulsómetro."
        }
    }
    func stopScan() { if central?.state == .poweredOn { central?.stopScan() }; scanEnd?.invalidate(); searching = false }
    func connect(_ p: CBPeripheral) {
        stopScan(); devices = []
        device = p; p.delegate = self; central?.connect(p)
        linked = true; state = "Conectando…"
    }
    func disconnect() {
        stopScan(); devices = []; linked = false
        if let p = device { device = nil; central?.cancelPeripheralConnection(p) }
        bpm = nil; state = "Sensor desconectado."
        if running && !demo { tick() }
    }
    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        if central.state == .poweredOn { if !demo { scan() } }
        else { disconnect(); state = "Bluetooth no disponible. Revisá los permisos." }
    }
    func centralManager(_ central: CBCentralManager, didDiscover p: CBPeripheral, advertisementData: [String:Any], rssi RSSI: NSNumber) {
        guard searching, !devices.contains(where: { $0.identifier == p.identifier }) else { return }
        devices.append(p)
    }
    func centralManager(_ central: CBCentralManager, didConnect p: CBPeripheral) {
        guard p == device else { return }
        p.discoverServices([hr])
    }
    func centralManager(_ central: CBCentralManager, didFailToConnect p: CBPeripheral, error: Error?) {
        if p == device { disconnect(); state = "No se pudo conectar. Intentá de nuevo." }
    }
    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral p: CBPeripheral, error: Error?) {
        guard device == p else { return }
        disconnect()
        if running && central.state == .poweredOn { connect(p); state = "Reconectando…" }
    }
    func peripheral(_ p: CBPeripheral, didDiscoverServices error: Error?) {
        guard p == device else { return }
        guard let service = p.services?.first(where: { $0.uuid == hr }) else { disconnect(); return }
        p.discoverCharacteristics([measurement], for: service)
    }
    func peripheral(_ p: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard p == device else { return }
        guard let c = service.characteristics?.first(where: { $0.uuid == measurement }) else { disconnect(); return }
        p.setNotifyValue(true, for: c)
    }
    func peripheral(_ p: CBPeripheral, didUpdateNotificationStateFor c: CBCharacteristic, error: Error?) {
        guard p == device else { return }
        if !c.isNotifying { disconnect(); state = "El sensor no transmite el pulso." }
        else { state = p.name ?? "Pulsómetro BLE" }
    }
    func peripheral(_ p: CBPeripheral, didUpdateValueFor c: CBCharacteristic, error: Error?) {
        guard p == device, !demo, c.uuid == measurement else { return }
        guard error == nil, let raw = c.value, let n = Zone.bpm(raw) else { bpm = nil; tick(); return }
        lastSample = now; bpm = n; tick()
    }
    func begin(_ low: Int, _ high: Int, wait: Int) {
        guard !running, low < high, demo || (bpm != nil && now-lastSample < 5) else { return }
        if demo { disconnect(); demoBand = .inside }
        zone = Zone(low, high, wait: Double(wait))
        start = Date(); running = true; paused = false; audioError = ""; result = nil
        tick(); alert(.inside, test: true)
    }
    func tick() {
        if !demo && now-lastSample >= 5 { bpm = nil }
        guard running && !paused else { return }
        if demo { bpm = demoBand == .low ? zone.low-4 : demoBand == .high ? zone.high+4 : (zone.low+zone.high)/2 }
        if let band = zone.tick(bpm,at: now) { alert(band) }
    }
    func togglePause(){
        if paused { paused = false; tick() }
        else { tick(); paused = true; zone.pause(); silence() }
    }
    func finish(){
        tick()
        let record = Run(id: UUID(), start: start, seconds: Int(zone.seconds), inside: Int(zone.inside), measured: Int(zone.measured), low: zone.low, high: zone.high)
        running = false; paused = false; silence()
        if !demo && record.seconds > 0 && canSave {
            do {
                let updated = [record] + history
                try JSONEncoder().encode(updated).write(to: file, options: [.atomic,.completeFileProtection])
                history = updated
            } catch { audioError = "No se pudo guardar. Compartí el resumen antes de salir." }
        }
        if !canSave { audioError = "Historial no disponible. Guardá el resumen por separado." }
        if demo { bpm = nil } else { disconnect() }
        result = record
    }
    func silence(){
        speaker.stopSpeaking(at: .immediate); player?.stop()
        try? AVAudioSession.sharedInstance().setActive(false,options: .notifyOthersOnDeactivation)
    }
    func alert(_ band: Band, test: Bool = false) {
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback,mode: .default,options: [.mixWithOthers])
            try session.setActive(true)
            if voice {
                let message: String
                switch band {
                case .low: message = "Debajo de tu zona"
                case .high: message = "Por encima de tu zona"
                case .inside: message = test ? "Avisos activados" : "De vuelta en zona"
                case .lost: message = "Sin señal de pulso"
                }
                speaker.stopSpeaking(at: .immediate)
                let speech = AVSpeechUtterance(string: message)
                speech.voice = AVSpeechSynthesisVoice(language:"es-MX")
                speaker.speak(speech)
            } else {
                let hz: Double = band == .low ? 390 : band == .high ? 960 : band == .lost ? 240 : 620
                player = try AVAudioPlayer(data: Self.tone(hz))
                if player?.play() != true { audioError = "No se pudo reproducir el tono." }
            }
        } catch { audioError = "Revisá la salida de audio y el volumen." }
    }
    static func tone(_ hz: Double) -> Data {
        var bytes = Data()
        func add(_ x: Int, _ size: Int) { for i in 0..<size { bytes.append(UInt8(truncatingIfNeeded: x >> (i*8))) } }
        let count = 8000
        bytes.append(contentsOf:"RIFF".utf8); add(36+count*2,4); bytes.append(contentsOf:"WAVEfmt ".utf8)
        add(16,4);add(1,2);add(1,2);add(22050,4);add(44100,4);add(2,2);add(16,2)
        bytes.append(contentsOf:"data".utf8);add(count*2,4)
        for i in 0..<count {
            let phase = 2 * Double.pi * hz * Double(i) / 22050
            add(Int(7000 * sin(phase) * sin(.pi * Double(i) / Double(count))),2)
        }
        return bytes
    }
}
