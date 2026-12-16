import Foundation

enum Band: String, Codable {
    case low = "Por debajo", inside = "En zona", high = "Por encima", lost = "Sin señal"
}

struct Zone {
    let low: Int
    let high: Int
    let wait: TimeInterval
    private(set) var seconds = 0.0
    private(set) var inside = 0.0
    private(set) var measured = 0.0
    private(set) var current = Band.lost
    private var notified = Band.inside
    private var since = 0.0
    private var last: TimeInterval?

    init(_ low: Int, _ high: Int, wait: TimeInterval = 5) {
        self.low = low; self.high = high; self.wait = wait
    }

    static func bpm(_ packet: Data) -> Int? {
        let a = [UInt8](packet)
        guard a.count >= 2 else { return nil }
        if a[0] & 0x04 != 0 && a[0] & 0x02 == 0 { return nil }
        var n = Int(a[1])
        if a[0] & 1 != 0 {
            guard a.count > 2 else { return nil }
            n += Int(a[2]) << 8
        }
        return (1...300).contains(n) ? n : nil
    }

    mutating func pause() { last = nil; current = .lost; notified = .inside }

    mutating func tick(_ bpm: Int?, at time: TimeInterval) -> Band? {
        let gap = max(0, time - (last ?? time))
        seconds += gap
        if gap <= 6 && current != .lost {
            measured += gap
            if current == .inside { inside += gap }
        }
        let next: Band
        if let bpm { next = bpm < low ? .low : (bpm > high ? .high : .inside) }
        else { next = .lost }
        if last == nil || next != current || gap > 6 { since = time }
        last = time; current = next
        let delay = next == .inside ? 2.0 : (next == .lost ? 0 : wait)
        guard next != notified, time - since >= delay else { return nil }
        notified = next
        return next
    }
}
