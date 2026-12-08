import Capacitor
import Foundation
import WidgetKit

/// 홈 화면 위젯에 자료를 넘기는 자체 플러그인. 웹 화면이 `@/platform/widget/widgetBridge`로 부른다.
/// 받은 JSON(모양은 `packages/contracts`의 `widget`)을 App Group 공유 폴더에 그대로 쓰고 위젯을 곧바로 다시 그리게 한다.
/// App Group ID는 저장소에 두지 않고 Info.plist의 `FuminekoAppGroup`(빌드 설정 `FUMINEKO_APP_GROUP`)에서 읽는다. 비어 있으면 넘길 곳이 없어 아무것도 하지 않는다.
@objc(FuminekoWidgetPlugin)
public class FuminekoWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FuminekoWidgetPlugin"
    public let jsName = "FuminekoWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
    ]

    /// `packages/contracts`의 `WIDGET_SNAPSHOT_FILE`과 같은 이름이다
    static let fileName = "widget.json"

    @objc func save(_ call: CAPPluginCall) {
        guard let json = call.getString("json") else {
            call.reject("json is required")
            return
        }
        guard let folder = Self.sharedFolder() else {
            call.resolve()
            return
        }
        do {
            try Data(json.utf8).write(to: folder.appendingPathComponent(Self.fileName), options: .atomic)
            WidgetCenter.shared.reloadAllTimelines()
            call.resolve()
        } catch {
            call.reject("could not write widget data", nil, error)
        }
    }

    /// 앱과 위젯 확장이 함께 읽는 폴더. App Group을 설정하지 않은 빌드면 nil이다
    static func sharedFolder() -> URL? {
        guard let group = Bundle.main.object(forInfoDictionaryKey: "FuminekoAppGroup") as? String, !group.isEmpty else {
            return nil
        }
        return FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)
    }
}
