import SwiftUI
import Capacitor
import WebKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        FuminekoBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// 앱에 묶은 웹 정적 빌드를 여는 화면. 기본과 다른 것은 라우터와 자체 플러그인 등록이다.
final class FuminekoBridgeViewController: CAPBridgeViewController {
    override func router() -> Router {
        StaticExportRouter()
    }

    /// npm 패키지가 아닌 자체 플러그인(`apps/mobile/plugins`)은 `cap sync`가 찾지 못하므로 여기서 등록한다
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(FuminekoWidgetPlugin())
        bridge?.registerPluginInstance(FuminekoBillingPlugin())
        bridge?.registerPluginInstance(FuminekoAppIconPlugin())
        // 첫 파일이 언어를 고르기 전에 기기 언어 목록 전체를 넣는다. 웹뷰의 navigator.languages는 첫 언어 하나뿐이다
        webView?.configuration.userContentController.addUserScript(
            WKUserScript(source: Self.deviceLanguagesScript(Locale.preferredLanguages), injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )
        // 문서를 다 읽으면 마지막 안전 영역을 한 번 더 넣는다. 첫 실행에서 값이 첫 문서보다 먼저 정해져 빈 문서에 들어간 경우를 덮는다
        loadingObservation = webView?.observe(\.isLoading, options: [.new]) { [weak self] webView, change in
            guard change.newValue == false, let insets = self?.injectedSafeArea else { return }
            webView.evaluateJavaScript(Self.safeAreaScript(insets))
        }
    }

    override func viewDidLoad() {
        // 첫 문서를 부르기 전에 덮어 시작 화면과 첫 그림 사이에 빈 화면이 보이지 않는다
        if let webView { LaunchCover.show(over: webView) }
        super.viewDidLoad()
    }

    /// 웹 화면에 마지막으로 넣은 안전 영역. 같은 값은 다시 넣지 않는다
    private var injectedSafeArea: UIEdgeInsets?
    private var loadingObservation: NSKeyValueObservation?

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        injectSafeArea()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        injectSafeArea()
    }

    /// 실제 기기의 첫 실행에서 웹뷰의 `env(safe-area-inset-*)`이 0으로 들어오는 때가 있어, 창의 안전 영역을
    /// CSS 변수 `--native-safe-area-top`·`--native-safe-area-bottom`으로 넣는다. 화면은 env()와 이 값 중 큰 값을 쓴다(`globals.css`).
    /// 지금 문서에는 바로 넣고, 새로 고침처럼 새로 여는 문서에는 문서 시작 스크립트로 넣는다(나중에 더한 스크립트가 뒤에 돌아 마지막 값이 남는다).
    private func injectSafeArea() {
        guard let webView, let insets = view.window?.safeAreaInsets, insets != injectedSafeArea else { return }
        injectedSafeArea = insets
        let source = Self.safeAreaScript(insets)
        // 스크립트는 값이 바뀔 때만 하나씩 는다(iPhone은 세로 고정). 지우는 길은 Capacitor 스크립트까지 지워 쓰지 않는다
        webView.configuration.userContentController.addUserScript(
            WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )
        webView.evaluateJavaScript(source)
    }

    /// 기기 언어 목록을 `window.fuminekoDeviceLanguages`로 넣는다. 이름은 `apps/web/src/platform/appLocale.ts`의 `APP_DEVICE_LANGUAGES`다
    static func deviceLanguagesScript(_ languages: [String]) -> String {
        let data = (try? JSONSerialization.data(withJSONObject: languages)) ?? Data("[]".utf8)
        return "window.fuminekoDeviceLanguages = \(String(decoding: data, as: UTF8.self));"
    }

    private static func safeAreaScript(_ insets: UIEdgeInsets) -> String {
        """
        document.documentElement.style.setProperty("--native-safe-area-top", "\(insets.top)px");
        document.documentElement.style.setProperty("--native-safe-area-bottom", "\(insets.bottom)px");
        """
    }
}

/// 웹 앱용 정적 빌드(`apps/web` `build:app`)는 페이지마다 폴더의 `index.html`이다(`/ko/app/report/` → `ko/app/report/index.html`).
/// Capacitor 기본 라우터는 확장자 없는 경로를 모두 첫 파일로 보내 새로 고침과 약관 링크가 오늘 화면으로 떨어지므로,
/// 그 폴더의 `index.html`이 있으면 그것을, 없으면 첫 파일(언어를 골라 오늘 화면을 연다)을 연다.
struct StaticExportRouter: Router {
    var basePath: String = ""

    func route(for path: String) -> String {
        let url = URL(fileURLWithPath: path)
        guard url.pathExtension.isEmpty else { return basePath + path }
        let trimmed = path.hasSuffix("/") ? String(path.dropLast()) : path
        let page = basePath + trimmed + "/index.html"
        if !trimmed.isEmpty, FileManager.default.fileExists(atPath: page) {
            return page
        }
        return basePath + "/index.html"
    }
}
