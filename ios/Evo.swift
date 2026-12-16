import SwiftUI
import WebKit
import CoreBluetooth

@main
struct EvoApp: App {
    @StateObject private var monitor = Monitor()
    var body: some Scene {
        WindowGroup {
            TabView {
                Live(m: monitor).tabItem { Label("En vivo",systemImage:"waveform.path.ecg") }
                NavigationStack {
                    List(monitor.history) { run in
                        VStack(alignment:.leading) {
                            Text(run.summary)
                            ShareLink(item:run.summary)
                        }
                    }.navigationTitle("Historial")
                    .overlay { if monitor.history.isEmpty { Text("Todavía no guardaste carreras.") } }
                }.tabItem { Label("Historial",systemImage:"clock") }
                VStack {
                    Link("Abrir EVÓ en Safari",destination:site)
                    Text("La vista integrada tiene datos locales separados de Safari.").font(.caption)
                    Web()
                }.tabItem { Label("EVÓ",systemImage:"square.grid.2x2") }
            }.preferredColorScheme(.dark).tint(.yellow)
        }
    }
}
private let site = URL(string:"https://alglezramos.github.io/FITTRACK/")!
struct Web: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        let view = WKWebView()
        view.allowsBackForwardNavigationGestures = true
        view.load(URLRequest(url: site))
        return view
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
struct Live: View {
    @ObservedObject var m: Monitor
    @AppStorage("lower") var lower = ""
    @AppStorage("upper") var upper = ""
    @AppStorage("delay") var delay = 5
    var valid: Bool {
        guard let a=Int(lower), let b=Int(upper) else {return false}
        return a>4 && a<b && b<=296
    }
    var body: some View {
        NavigationStack {
            List {
                Section {
                    VStack(spacing:6) {
                        Text(m.demo ? "SIMULACIÓN" : m.state).font(.caption.bold()).foregroundStyle(.yellow)
                        Text(m.bpm.map { String($0) } ?? "—").font(.system(size:76,weight:.black,design:.rounded)).monospacedDigit()
                        Text("LATIDOS POR MINUTO").font(.caption)
                        if m.running {
                            Text(m.paused ? "Pausa" : m.zone.current.rawValue).font(.title2.bold())
                            Text("Objetivo \(m.zone.low)–\(m.zone.high) · \(clock(Int(m.zone.seconds)))")
                            Text("En zona · \(clock(Int(m.zone.inside)))").foregroundStyle(.yellow)
                        }
                    }.frame(maxWidth:.infinity)
                }
                if m.running {
                    if m.demo {
                        Picker("Simular",selection:$m.demoBand){
                            Text("Bajo").tag(Band.low)
                            Text("Dentro").tag(Band.inside)
                            Text("Alto").tag(Band.high)
                        }.pickerStyle(.segmented)
                    }
                    Button(m.paused ? "Reanudar" : "Pausar"){m.togglePause()}
                    Button("Terminar",role:.destructive){m.finish()}
                } else {
                    if let run=m.result {
                        Section("Última sesión"){
                            Text(run.summary)
                            if m.history.contains(where:{$0.id==run.id}) {ShareLink(item:run.summary)}
                            else { Text("Sin guardar").foregroundStyle(.secondary) }
                        }
                    }
                    Toggle("Simular sin sensor",isOn:$m.demo).onChange(of:m.demo){_,_ in m.disconnect();m.result=nil}
                    if !m.demo { sensor }
                    Section("Rango de carrera · lpm"){
                        HStack{
                            TextField("Mínimo",text:$lower)
                            Text("a")
                            TextField("Máximo",text:$upper)
                        }.keyboardType(.numberPad)
                        Text("Para Z2 y Z3, copiá el límite inferior de Z2 y el superior de Z3 de tu WHOOP.").font(.caption)
                        Picker("Tiempo fuera del rango",selection:$delay){
                            ForEach([1,3,5,10],id:\.self){n in Text("\(n) s").tag(n)}
                        }
                        Toggle("Voz en español",isOn:$m.voice)
                        Button(m.voice ? "Probar voz" : "Probar tono"){m.alert(.inside,test:true)}
                    }
                    Button(m.demo ? "Iniciar demostración" : "Iniciar carrera"){
                        if let a=Int(lower),let b=Int(upper),valid{m.begin(a,b,wait:delay)}
                    }.disabled(!valid || (!m.demo && m.bpm == nil))
                }
                if m.running && !m.demo && m.bpm == nil {sensor}
                if !m.audioError.isEmpty {Text(m.audioError).foregroundStyle(.red)}
            }.navigationTitle("EVÓ Live").scrollDismissesKeyboard(.immediately)
        }
    }
    @ViewBuilder var sensor: some View {
        if m.linked {Button("Desconectar sensor"){m.disconnect()}}
        else {
            Button(m.searching ? "Buscando…" : "Buscar WHOOP por Bluetooth"){m.scan()}.disabled(m.searching)
            ForEach(m.devices,id:\.identifier){p in
                Button(p.name ?? String(p.identifier.uuidString.prefix(8))){m.connect(p)}
            }
        }
    }
}
