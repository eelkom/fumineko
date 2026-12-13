import Capacitor
import Foundation

/// 단골 결제를 StoreKit 2로 하는 자체 플러그인. 웹 화면은 `@/platform/billing/service`로만 부른다.
/// 단골 판정의 정본은 Apple 서명 검증을 통과한 현재 권한이고, StoreKit 부분은 `DangolStore`에 있다.
@objc(FuminekoBillingPlugin)
public class FuminekoBillingPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FuminekoBillingPlugin"
    public let jsName = "FuminekoBilling"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "entitlements", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
    ]

    private var updates: Task<Void, Never>?

    override public func load() {
        updates = DangolStore.listen { [weak self] list in
            self?.notifyListeners("entitlementsChanged", data: ["entitlements": list])
        }
    }

    deinit {
        updates?.cancel()
    }

    @objc func products(_ call: CAPPluginCall) {
        guard let ids = call.getArray("ids", String.self) else {
            call.reject("ids is required")
            return
        }
        Task {
            do {
                call.resolve(["products": try await DangolStore.products(ids)])
            } catch {
                call.reject("products failed", nil, error)
            }
        }
    }

    @objc func entitlements(_ call: CAPPluginCall) {
        Task {
            call.resolve(["entitlements": await DangolStore.currentEntitlements()])
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else {
            call.reject("id is required")
            return
        }
        let raw = call.getString("appAccountToken")
        let token = raw.flatMap(UUID.init(uuidString:))
        if raw != nil && token == nil {
            call.reject("appAccountToken must be a UUID")
            return
        }
        Task {
            do {
                call.resolve(try await DangolStore.purchase(id, appAccountToken: token))
            } catch {
                call.reject("purchase failed", nil, error)
            }
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do {
                call.resolve(["entitlements": try await DangolStore.restore()])
            } catch {
                call.reject("restore failed", nil, error)
            }
        }
    }
}
