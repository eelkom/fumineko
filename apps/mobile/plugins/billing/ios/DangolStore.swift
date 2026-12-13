import Foundation
import StoreKit

/// 단골 결제의 StoreKit 2 부분. Capacitor 없이 돌아 StoreKitTest로 시험한다(`ios/App/BillingTests`).
/// 결과는 웹 쪽 `@/platform/billing/service`가 받는 모양의 사전이다.
enum DangolStore {
    enum Failure: Error {
        case productNotFound
        case unverified
        case unknownResult
    }

    /// 상품마다 현지 가격 글, 가격, 통화, 무료 체험 유무, 이 사람의 체험 자격
    static func products(_ ids: [String]) async throws -> [[String: Any]] {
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
        return list
    }

    /// 산다. 로그인했으면 계정 id(UUID)를 appAccountToken으로 실어 서버 알림이 계정을 찾게 한다
    static func purchase(_ id: String, appAccountToken: UUID?) async throws -> [String: Any] {
        guard let product = try await Product.products(for: [id]).first else { throw Failure.productNotFound }
        var options: Set<Product.PurchaseOption> = []
        if let appAccountToken {
            options.insert(.appAccountToken(appAccountToken))
        }
        let result: String
        switch try await product.purchase(options: options) {
        case .success(let verification):
            guard case .verified(let transaction) = verification else { throw Failure.unverified }
            await transaction.finish()
            result = "purchased"
        case .userCancelled:
            result = "cancelled"
        case .pending:
            result = "pending"
        @unknown default:
            throw Failure.unknownResult
        }
        return ["result": result, "entitlements": await currentEntitlements()]
    }

    /// 구매 복원. App Store와 거래를 다시 맞춘 뒤 현재 권한을 준다. Apple 로그인 창을 닫으면 맞추지 않고 지금 권한을 준다
    static func restore() async throws -> [[String: Any]] {
        do {
            try await AppStore.sync()
        } catch StoreKitError.userCancelled {
            // 닫았으면 기기에 있는 권한만 본다
        }
        return await currentEntitlements()
    }

    /// 서명 검증을 통과하고 환불되지 않은 현재 권한. 권한마다 서명 거래와 원거래 번호를 함께 넘겨 계정 기록에 그대로 보낸다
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

    /// 앱 밖에서 생긴 거래(갱신, 환불, 다른 기기 구매, 승인 뒤 결제)를 듣는다. 거래를 마무리하고 바뀐 권한을 넘긴다
    static func listen(_ changed: @escaping ([[String: Any]]) -> Void) -> Task<Void, Never> {
        Task {
            for await result in Transaction.updates {
                if case .verified(let transaction) = result {
                    await transaction.finish()
                }
                changed(await currentEntitlements())
            }
        }
    }
}
