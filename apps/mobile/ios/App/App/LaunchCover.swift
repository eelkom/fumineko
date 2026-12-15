import UIKit
import WebKit

/// 앱을 켠 뒤 웹 화면이 처음 그려질 때까지 iOS 시작 화면과 똑같은 그림을 웹뷰 위에 덮어 둔다.
/// 그림은 `LaunchScreen` 스토리보드를 그대로 불러 쓴다. 웹의 준비 신호가 오거나 `timeout`이 지나면 흐려지며 걷힌다.
/// 앱 실행마다 한 번뿐이라 웹 화면을 새로 고쳐도 다시 덮지 않는다.
final class LaunchCover: UIView {
    /// 준비 신호의 이름. `apps/web/src/platform/launchCover/LaunchReady.tsx`의 `LAUNCH_READY_HANDLER`와 같다
    static let readyHandler = "fuminekoLaunchReady"
    private static let timeout: TimeInterval = 5
    /// 모션 토큰 `duration.fast`와 같다
    private static let fade: TimeInterval = 0.2

    private var isLeaving = false

    /// 웹뷰를 덮고 준비 신호를 기다린다
    static func show(over webView: WKWebView) {
        guard let screen = UIStoryboard(name: "LaunchScreen", bundle: nil).instantiateInitialViewController()?.view else { return }
        let cover = LaunchCover(frame: webView.bounds)
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        screen.frame = cover.bounds
        screen.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        cover.addSubview(screen)
        webView.addSubview(cover)
        webView.configuration.userContentController.add(ReadyListener(cover: cover), name: readyHandler)
        DispatchQueue.main.asyncAfter(deadline: .now() + timeout) { [weak cover] in cover?.leave() }
    }

    /// 그림만 흐리고 덮개는 끝까지 남겨, 걷히는 동안의 누르기가 아래 웹 화면으로 가지 않게 한다
    fileprivate func leave() {
        guard !isLeaving else { return }
        isLeaving = true
        UIView.animate(withDuration: Self.fade, animations: {
            self.subviews.forEach { $0.alpha = 0 }
        }, completion: { _ in
            self.removeFromSuperview()
        })
    }
}

/// 웹뷰는 신호를 받는 쪽을 강하게 잡으므로, 덮개를 약하게 들고 걷힌 뒤의 신호는 흘려보낸다
private final class ReadyListener: NSObject, WKScriptMessageHandler {
    private weak var cover: LaunchCover?

    init(cover: LaunchCover) {
        self.cover = cover
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        cover?.leave()
    }
}
