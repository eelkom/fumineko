import SwiftUI
import WidgetKit

/// 후미네 마당 위젯. 왼쪽(큰 것은 위)에 그 시의 마당 무대를 액자로 두고, 캡션에 그 시의 제목, 색 우표, 만난 날, 시각을 싣는다.
/// 무대는 한 시간마다 다시 그려 하늘과 친구와 후미 얼굴이 시간대를 따라 바뀐다. 단골이 아니면 예시를 덮은 잠긴 위젯이다
struct YardWidgetView: View {
    let entry: SnapshotEntry
    let family: WidgetFamily

    private var size: CGSize { family == .systemLarge ? WidgetSize.large : WidgetSize.medium }

    var body: some View {
        if let day = entry.day, let snapshot = entry.snapshot {
            if entry.locked {
                LockedWidgetView(name: snapshot.lock.yard, lock: snapshot.lock, size: size) {
                    if let sample = entry.underCover { YardWidgetView(entry: sample, family: family) }
                }
            } else {
                let slot = day.yard.slot(hour: LocalDay.calendar.component(.hour, from: entry.date))
                let hour = snapshot.hourText(at: entry.date, calendar: LocalDay.calendar)
                if family == .systemLarge {
                    large(day.yard, slot, text: snapshot.yard, locale: snapshot.locale, oneLine: Self.oneLine(slot.title, locale: snapshot.locale))
                } else {
                    medium(day.yard, slot, text: snapshot.yard, locale: snapshot.locale, hour: hour)
                }
            }
        } else {
            EmptyWidgetView(size: size)
        }
    }

    /// 큰 위젯은 제목을 한 줄로 싣는다. 일본어는 띄어 쓰지 않아 줄바꿈을 그냥 지운다
    static func oneLine(_ title: String, locale: String) -> String {
        title.split(separator: "\n").joined(separator: locale == "ja" ? "" : " ")
    }

    private func label(_ text: String) -> some View {
        Text(text)
            .font(.system(size: 10, weight: .medium))
            .tracking(1.6)
            .foregroundColor(FuminekoColor.ink3)
            .lineLimit(1)
    }

    private func medium(_ yard: WidgetDay.Yard, _ slot: WidgetDay.Yard.Slot, text: WidgetSnapshot.YardText, locale: String, hour: String) -> some View {
        let lines = slot.title.split(separator: "\n").map(String.init)
        return WidgetCanvas(width: WidgetSize.medium.width, height: WidgetSize.medium.height) {
            YardWindow(yard: yard, slot: slot, home: text.home, locale: locale, size: CGSize(width: 170, height: 146), stage: YardWindow.mediumStage)
                .at(12, 12, 170, 146)
            label(text.label).frame(width: 104, alignment: .leading).offset(x: 194, y: 22)
            ForEach(Array(lines.prefix(2).enumerated()), id: \.offset) { index, line in
                Text(line)
                    .font(.system(size: 15, weight: .bold))
                    .foregroundColor(FuminekoColor.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .frame(width: 158, alignment: .leading)
                    .offset(x: 194, y: 46 + CGFloat(index) * 22)
            }
            ToneStamp(tone: slot.tone).at(194, 118, 20, 24)
            Text(yard.met)
                .font(.system(size: 13, weight: .bold))
                .foregroundColor(FuminekoColor.ink)
                .lineLimit(1)
                .frame(width: 130, alignment: .leading)
                .offset(x: 222, y: 117)
            Text(hour)
                .font(.system(size: 12))
                .foregroundColor(FuminekoColor.ink3)
                .lineLimit(1)
                .frame(width: 130, alignment: .leading)
                .offset(x: 222, y: 135)
            Postmark(date: yard.postmark).at(304, 16, 44, 44)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(lines.joined(separator: " ")), \(yard.met), \(hour)"))
    }

    private func large(_ yard: WidgetDay.Yard, _ slot: WidgetDay.Yard.Slot, text: WidgetSnapshot.YardText, locale: String, oneLine: String) -> some View {
        WidgetCanvas(width: WidgetSize.large.width, height: WidgetSize.large.height) {
            label(text.label).frame(width: 200, alignment: .leading).offset(x: 16, y: 18)
            YardWindow(yard: yard, slot: slot, home: text.home, locale: locale, size: CGSize(width: 332, height: 276), stage: YardWindow.largeStage)
                .at(16, 40, 332, 276)
            ToneStamp(tone: slot.tone).at(16, 330, 20, 24)
            Text(oneLine)
                .font(.system(size: 13, weight: .bold))
                .foregroundColor(FuminekoColor.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .frame(width: 300, alignment: .leading)
                .offset(x: 44, y: 329)
            Text(yard.metLong)
                .font(.system(size: 12))
                .foregroundColor(FuminekoColor.ink3)
                .lineLimit(1)
                .frame(width: 300, alignment: .leading)
                .offset(x: 44, y: 347)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(oneLine), \(yard.metLong)"))
    }
}

/// 무대 액자. 흰 바탕에 접힘선 색 1pt 테두리이고, 무대를 액자 안 시안 자리에 맞춰 줄이거나 늘려 아래쪽(후미가 누운 자리)을 보인다.
/// 위쪽은 그늘처럼 18pt 동안 살짝 어둡다
struct YardWindow: View {
    let yard: WidgetDay.Yard
    let slot: WidgetDay.Yard.Slot
    let home: String?
    let locale: String
    let size: CGSize
    /// 액자 안 무대 자리. 액자보다 크면 넘친 곳은 잘린다
    let stage: CGRect

    /// 무대 폭을 액자 폭에 맞추고 무대 아래 끝을 액자 아래 끝에 둔다(시안 기본 위젯)
    static let mediumStage = CGRect(x: 0, y: -22.5, width: 170, height: 168.5)
    static let largeStage = CGRect(x: 0, y: -53.1, width: 332, height: 329.1)

    var body: some View {
        let scale = stage.width / YardStage.size.width
        ZStack(alignment: .topLeading) {
            Color.white
            YardStage(yard: yard, slot: slot, home: home, locale: locale)
                .scaleEffect(scale, anchor: .topLeading)
                .offset(x: stage.minX, y: stage.minY)
            LinearGradient(colors: [Color.black.opacity(0.18), Color.black.opacity(0)], startPoint: .top, endPoint: .bottom)
                .frame(width: size.width, height: 18)
        }
        .frame(width: size.width, height: size.height, alignment: .topLeading)
        .clipped()
        .overlay(Rectangle().stroke(FuminekoColor.fold, lineWidth: 1))
    }
}

/// 마당 무대 한 칸. 시안 무대(332×329.33) 좌표로 하늘, 테마, 뒤 친구, 후미, 목도리, 앞 친구, 머리 소품 순으로 겹친다
struct YardStage: View {
    let yard: WidgetDay.Yard
    let slot: WidgetDay.Yard.Slot
    let home: String?
    let locale: String

    static let size = CGSize(width: 332, height: 329.33)

    /// 그림마다 무대 안 자리
    enum Place {
        /// 하늘 그림 속 집 간판의 테두리 안쪽
        static let sign = CGRect(x: 14, y: 147, width: 24.2, height: 8.7)
        static let fumi = CGRect(x: 108.0, y: 244.4, width: 148.33, height: 82.33)
        static let head = CGRect(x: 180.0, y: 248.8, width: 66.67, height: 35.67)
        static let nightcap = CGRect(x: 180.0, y: 246.6, width: 66.67, height: 38)
        static let neck = CGRect(x: 150.5, y: 278.7, width: 24.33, height: 48.67)
        static let soba = CGRect(x: 132.1, y: 260.5, width: 75.67, height: 28)
        static let pote = CGRect(x: 205.5, y: 162.0, width: 89.33, height: 44.67)
        static let yuzu = CGRect(x: 187.3, y: 167.2, width: 97, height: 42)
        /// 셋이 다 모인 날 유즈는 포테 왼쪽 뒤로 비켜 작게 앉는다
        static let yuzuGathered = CGRect(x: 124.9, y: 174.0, width: 81.2, height: 35.2)
        static let theme = CGRect(x: 0, y: 0, width: 332, height: 224.67)
    }

    static func place(_ friend: WidgetFriend, gathered: Bool) -> CGRect {
        switch friend {
        case .soba: return Place.soba
        case .pote: return Place.pote
        case .yuzu: return gathered ? Place.yuzuGathered : Place.yuzu
        }
    }

    var body: some View {
        let gathered = slot.friends.count == WidgetFriend.allCases.count
        ZStack(alignment: .topLeading) {
            Art("yard-sky-\(slot.sky.rawValue)").at(0, 0, Self.size.width, Self.size.height)
            if let home {
                HomeSign(text: home, locale: locale, night: slot.sky == .night).at(Place.sign)
            }
            if let theme = yard.theme {
                Art("yard-theme-\(theme.rawValue)").at(Place.theme)
            }
            ForEach(slot.friends.filter { $0 != .soba }, id: \.self) { friend in
                Art("yard-friend-\(friend.rawValue)").at(Self.place(friend, gathered: gathered))
            }
            Art("yard-fumi-\(slot.face.rawValue)").at(Place.fumi)
            if let neck = yard.neck {
                Art("yard-wear-\(neck.rawValue)").at(Place.neck)
            }
            if slot.friends.contains(.soba) {
                Art("yard-friend-soba").at(Place.soba)
            }
            if let head = yard.head {
                Art("yard-wear-\(head.rawValue)").at(head == .nightcap ? Place.nightcap : Place.head)
            }
        }
        .frame(width: Self.size.width, height: Self.size.height, alignment: .topLeading)
    }
}

/// 집 간판 글. 하늘 그림의 간판에는 한국어가 그려져 있어 간판 바탕색으로 덮고 앱이 넘긴 그 언어의 글을 쓴다
struct HomeSign: View {
    let text: String
    let locale: String
    let night: Bool

    static let textSize = HandFont.Size(base: 8, japanese: 6)
    static let minScale: CGFloat = 0.7
    /// 밤 하늘 그림의 간판 바탕
    static let nightPaper = Color(red: 241 / 255, green: 235 / 255, blue: 225 / 255)

    var body: some View {
        Text(text)
            .font(HandFont.font(locale, Self.textSize))
            .foregroundColor(FuminekoColor.brown.opacity(night ? 0.85 : 0.75))
            .lineLimit(1)
            .minimumScaleFactor(Self.minScale)
            .frame(width: YardStage.Place.sign.width, height: YardStage.Place.sign.height)
            .background(night ? Self.nightPaper : Color.white)
    }
}

/// 캡션의 색 우표. 그 시 무대 분위기 색 바탕에 흰 점선 테두리다
struct ToneStamp: View {
    let tone: WidgetTone

    static func color(_ tone: WidgetTone) -> Color {
        switch tone {
        case .yellow: return FuminekoColor.mood4
        case .winter: return FuminekoColor.yardToneWinter
        case .night: return FuminekoColor.yardToneNight
        case .blossom: return FuminekoColor.yardToneBlossom
        }
    }

    var body: some View {
        Rectangle()
            .fill(Self.color(tone))
            .overlay(Rectangle().stroke(Color.white, style: StrokeStyle(lineWidth: 2, dash: [2, 2])))
    }
}

/// 중간 위젯 오른쪽 위 소인. 갈색 원 안에 FUMI와 날짜(M.D)를 둔다
struct Postmark: View {
    let date: String

    var body: some View {
        ZStack(alignment: .top) {
            Circle().stroke(FuminekoColor.postmark, lineWidth: 1.2)
            Text("FUMI")
                .font(.system(size: 7, weight: .bold))
                .foregroundColor(FuminekoColor.postmark)
                .offset(y: 12)
            Text(date)
                .font(.system(size: 9, weight: .bold))
                .foregroundColor(FuminekoColor.postmark)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(width: 38)
                .offset(y: 21)
        }
    }
}

/// 단골이 아닐 때의 마당, 감정 달력, 편지 위젯. 정해 둔 예시(자기 자료가 아니다)를 어둡게 덮고 가운데 종이 딱지에
/// 단골 전용이라는 말과 눌러서 단골 혜택을 보라는 한 줄을 둔다. 누르면 앱의 후미 탭이 열린다.
/// 홈 화면의 틴트와 투명에서도 이 모습 그대로 그린다. 바탕을 뗄 수 없는 위젯이라 시스템이 밝기를 남긴 채 색만 바꿔 딱지의 글자가 읽힌다
struct LockedWidgetView<Sample: View>: View {
    let name: String
    let lock: WidgetSnapshot.Lock
    let size: CGSize
    @ViewBuilder let sample: () -> Sample

    var body: some View {
        ZStack {
            sample()
            FuminekoColor.scrim
            GeometryReader { proxy in
                label
                    .scaleEffect(min(proxy.size.width / size.width, proxy.size.height / size.height))
                    .frame(width: proxy.size.width, height: proxy.size.height)
            }
        }
        .paperBackground()
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(name), \(lock.body), \(lock.action)"))
    }

    private var label: some View {
        VStack(spacing: 5) {
            HStack(spacing: 6) {
                Image(systemName: "lock.fill").font(.system(size: 13))
                Text(lock.body).font(.system(size: 16, weight: .bold))
            }
            .foregroundColor(FuminekoColor.ink)
            Text(lock.action)
                .font(.system(size: 12, weight: .medium))
                .foregroundColor(FuminekoColor.brown)
        }
        .lineLimit(1)
        .fixedSize()
        .padding(.horizontal, 20)
        .frame(minWidth: 156, minHeight: 58)
        .background(FuminekoColor.bg)
    }
}

extension View {
    func at(_ rect: CGRect) -> some View {
        at(rect.minX, rect.minY, rect.width, rect.height)
    }
}
