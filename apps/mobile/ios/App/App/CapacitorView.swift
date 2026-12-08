import SwiftUI
import Capacitor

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
