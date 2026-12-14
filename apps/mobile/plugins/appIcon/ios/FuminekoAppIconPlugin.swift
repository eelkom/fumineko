import Capacitor
import UIKit

/// 홈 화면 앱 아이콘을 바꾸는 자체 플러그인. 웹 화면이 `@/platform/appIcon/appIconBridge`로 부른다.
/// 이름은 Asset catalog의 대체 아이콘 세트 이름(`packages/contracts`의 `APP_ICONS`)이고, nil이면 기본 아이콘이다.
/// 바꾸면 iOS가 "아이콘을 변경했습니다" 알림을 스스로 띄운다
@objc(FuminekoAppIconPlugin)
public class FuminekoAppIconPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FuminekoAppIconPlugin"
    public let jsName = "FuminekoAppIcon"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
    ]

    @objc func get(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let app = UIApplication.shared
            var result: JSObject = ["supported": app.supportsAlternateIcons]
            if let name = app.alternateIconName {
                result["name"] = name
            } else {
                result["name"] = NSNull()
            }
            call.resolve(result)
        }
    }

    @objc func set(_ call: CAPPluginCall) {
        let name = call.getString("name")
        DispatchQueue.main.async {
            let app = UIApplication.shared
            guard app.supportsAlternateIcons else {
                call.reject("alternate icons are not supported")
                return
            }
            // 같은 아이콘을 다시 고르면 iOS 알림 없이 그대로 둔다
            guard app.alternateIconName != name else {
                call.resolve()
                return
            }
            app.setAlternateIconName(name) { error in
                if let error {
                    call.reject("could not change the app icon", nil, error)
                } else {
                    call.resolve()
                }
            }
        }
    }
}
