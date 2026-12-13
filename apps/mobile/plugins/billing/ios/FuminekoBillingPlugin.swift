import Capacitor
import Foundation
import StoreKit

/// 단골 결제를 StoreKit 2로 하는 자체 플러그인. 웹 화면은 `@/platform/billing/service`로만 부른다.
/// 단골 판정의 정본은 Apple 서명 검증을 통과한 현재 권한(`Transaction.currentEntitlements`)이다.
/// 권한마다 서명 거래(JWS)와 원거래 번호를 함께 넘겨, 웹 쪽이 계정 기록을 남길 때 그대로 보낸다.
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

    /// 앱 밖에서 생긴 거래(갱신, 환불, 다른 기기 구매, 승인 뒤 결제)를 듣고 바뀐 권한을 알린다
    override public func load() {
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let transaction) = result {
                    await transaction.finish()
                }
                guard let self else { return }
                let list = await Self.currentEntitlements()
                self.notifyListeners("entitlementsChanged", data: ["entitlements": list])
            }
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
                var list: [[String: Any]] = []
                for product in try await Product.products(for: ids) {
                    var introFree = false
                    var trialEligible = false
                    if let subscription = product.subscription {
                        introFree = subscription.introductoryOffer?.paymentMode == .freeTrial
                        trialEligible = await subscription.isEligibleForIntroOffer
                    }
                    list.append([
                        "id": product.id,
                        "displayPrice": product.displayPrice,
                        "price": NSDecimalNumber(decimal: product.price).doubleValue,
                        "currencyCode": product.priceFormatStyle.currencyCode,
                        "introFree": introFree,
                        "trialEligible": trialEligible,
                    ])
                }
                call.resolve(["products": list])
            } catch {
                call.reject("products failed", nil, error)
            }
        }
    }

    @objc func entitlements(_ call: CAPPluginCall) {
        Task {
            call.resolve(["entitlements": await Self.currentEntitlements()])
        }
    }

    /// 산다. 로그인했으면 계정 id(UUID)를 appAccountToken으로 실어 서버 알림이 계정을 찾게 한다
    @objc func purchase(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else {
            call.reject("id is required")
            return
        }
        let token = call.getString("appAccountToken").flatMap(UUID.init(uuidString:))
        Task {
            do {
                guard let product = try await Product.products(for: [id]).first else {
                    call.reject("product not found")
                    return
                }
                var options: Set<Product.PurchaseOption> = []
                if let token {
                    options.insert(.appAccountToken(token))
                }
                switch try await product.purchase(options: options) {
                case .success(let verification):
                    guard case .verified(let transaction) = verification else {
                        call.reject("transaction failed verification")
                        return
                    }
                    await transaction.finish()
                    call.resolve(["result": "purchased", "entitlements": await Self.currentEntitlements()])
                case .userCancelled:
                    call.resolve(["result": "cancelled", "entitlements": await Self.currentEntitlements()])
                case .pending:
                    call.resolve(["result": "pending", "entitlements": await Self.currentEntitlements()])
                @unknown default:
                    call.reject("unknown purchase result")
                }
            } catch {
                call.reject("purchase failed", nil, error)
            }
        }
    }

    /// 구매 복원. App Store와 거래를 다시 맞춘 뒤 현재 권한을 준다. Apple 로그인 창을 닫으면 맞추지 않고 지금 권한을 준다
    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
            } catch StoreKitError.userCancelled {
                // 닫았으면 기기에 있는 권한만 본다
            } catch {
                call.reject("restore failed", nil, error)
                return
            }
            call.resolve(["entitlements": await Self.currentEntitlements()])
        }
    }

    /// 서명 검증을 통과하고 환불되지 않은 현재 권한
    static func currentEntitlements() async -> [[String: Any]] {
        var list: [[String: Any]] = []
        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result, transaction.revocationDate == nil else { continue }
            var item: [String: Any] = [
                "productId": transaction.productID,
                "originalId": String(transaction.originalID),
                "isTrial": transaction.offerType == .introductory,
                "willRenew": await willRenew(transaction),
                "jws": result.jwsRepresentation,
            ]
            if let expires = transaction.expirationDate {
                item["expiresAt"] = ISO8601DateFormatter().string(from: expires)
            }
            list.append(item)
        }
        return list
    }

    /// 구독이 다음 결제로 이어지는가. 평생이거나 갱신 정보를 읽지 못하면 false다
    private static func willRenew(_ transaction: Transaction) async -> Bool {
        guard transaction.productType == .autoRenewable, let group = transaction.subscriptionGroupID,
              let statuses = try? await Product.SubscriptionInfo.status(for: group) else { return false }
        for status in statuses {
            if case .verified(let renewal) = status.renewalInfo, renewal.originalTransactionID == transaction.originalID {
                return renewal.willAutoRenew
            }
        }
        return false
    }
}
