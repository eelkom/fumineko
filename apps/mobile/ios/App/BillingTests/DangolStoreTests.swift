import StoreKit
import StoreKitTest
import XCTest

/// 단골 결제의 StoreKit 2 부분을 `packages/contracts/generated/Dangol.storekit`의 상품으로 시험한다(결제 창 없이 기기 안에서)
final class DangolStoreTests: XCTestCase {
    private var session: SKTestSession!
    private let yearly = "com.fumineko.app.dangol.yearly"
    private let monthly = "com.fumineko.app.dangol.monthly"
    private let lifetime = "com.fumineko.app.dangol.lifetime"

    override func setUp() async throws {
        session = try SKTestSession(configurationFileNamed: "Dangol")
        session.clearTransactions()
        session.resetToDefaultState()
        // resetToDefaultState가 결제 창 설정도 되돌리므로 그 뒤에 끈다
        session.disableDialogs = true
    }

    /// 이 상품의 가장 최근 검증된 거래
    private func latestVerified(_ id: String) async -> Transaction? {
        guard case .verified(let transaction)? = await Transaction.latest(for: id) else { return nil }
        return transaction
    }

    override func tearDown() {
        session.clearTransactions()
    }

    func testAC8_상품_셋을_현지_가격_글과_함께_주고_연간만_무료_체험이_있다() async throws {
        let products = try await DangolStore.products([yearly, monthly, lifetime])
        let byId = Dictionary(uniqueKeysWithValues: products.map { ($0["id"] as! String, $0) })
        XCTAssertEqual(Set(byId.keys), [yearly, monthly, lifetime])
        XCTAssertEqual(byId[yearly]?["introFree"] as? Bool, true)
        XCTAssertEqual(byId[yearly]?["trialEligible"] as? Bool, true)
        XCTAssertEqual(byId[monthly]?["introFree"] as? Bool, false)
        XCTAssertEqual(byId[lifetime]?["introFree"] as? Bool, false)
        XCTAssertNotNil(byId[yearly]?["displayPrice"] as? String)
    }

    func testAC8_연간을_사면_체험_중인_현재_권한이_되고_체험_자격은_사라진다() async throws {
        let token = UUID()
        let bought = try await DangolStore.purchase(yearly, appAccountToken: token)
        XCTAssertEqual(bought["result"] as? String, "purchased")
        let list = try XCTUnwrap(bought["entitlements"] as? [[String: Any]])
        let owned = try XCTUnwrap(list.first { $0["productId"] as? String == yearly })
        XCTAssertEqual(owned["isTrial"] as? Bool, true)
        XCTAssertEqual(owned["willRenew"] as? Bool, true)
        XCTAssertNotNil(owned["expiresAt"] as? String)
        XCTAssertFalse((owned["jws"] as? String ?? "").isEmpty)
        XCTAssertFalse((owned["originalId"] as? String ?? "").isEmpty)
        // 계정을 잇는 토큰이 거래에 실린다
        let latest = await latestVerified(yearly)
        let transaction = try XCTUnwrap(latest)
        XCTAssertEqual(transaction.appAccountToken, token)

        let again = try await DangolStore.products([yearly])
        XCTAssertEqual(again.first?["trialEligible"] as? Bool, false)
    }

    func testAC8_평생을_사면_만료_없이_갱신하지_않는_권한이다() async throws {
        let bought = try await DangolStore.purchase(lifetime, appAccountToken: nil)
        let list = try XCTUnwrap(bought["entitlements"] as? [[String: Any]])
        let owned = try XCTUnwrap(list.first { $0["productId"] as? String == lifetime })
        XCTAssertEqual(owned["willRenew"] as? Bool, false)
        XCTAssertEqual(owned["isTrial"] as? Bool, false)
        XCTAssertNil(owned["expiresAt"])
    }

    func testAC8_해지하면_권한은_남고_다음_갱신은_하지_않는다() async throws {
        _ = try await DangolStore.purchase(monthly, appAccountToken: nil)
        let transaction = try XCTUnwrap(session.allTransactions().first { $0.productIdentifier == monthly })
        try session.disableAutoRenewForTransaction(identifier: transaction.identifier)
        let list = await DangolStore.currentEntitlements()
        let owned = try XCTUnwrap(list.first { $0["productId"] as? String == monthly })
        XCTAssertEqual(owned["willRenew"] as? Bool, false)
    }

    func testAC8_환불된_거래는_현재_권한에서_빠진다() async throws {
        _ = try await DangolStore.purchase(lifetime, appAccountToken: nil)
        let transaction = try XCTUnwrap(session.allTransactions().first { $0.productIdentifier == lifetime })
        try session.refundTransaction(identifier: transaction.identifier)
        // 환불은 거래 기록에 조금 늦게 닿는다. 앱은 Transaction.updates로 듣고, 여기서는 3초까지 다시 본다
        var owned = true
        for _ in 0..<30 where owned {
            owned = await DangolStore.currentEntitlements().contains { $0["productId"] as? String == lifetime }
            if owned { try await Task.sleep(nanoseconds: 100_000_000) }
        }
        XCTAssertFalse(owned)
    }

    func testAC8_승인을_기다리는_구매는_pending이고_권한이_없다() async throws {
        session.askToBuyEnabled = true
        let bought = try await DangolStore.purchase(monthly, appAccountToken: nil)
        XCTAssertEqual(bought["result"] as? String, "pending")
        XCTAssertEqual((bought["entitlements"] as? [[String: Any]])?.count, 0)
    }

    @available(iOS 17.0, *)
    func testAC8_결제가_실패하면_오류를_던진다() async throws {
        try await session.setSimulatedError(.generic(.unknown), forAPI: .purchase)
        do {
            _ = try await DangolStore.purchase(monthly, appAccountToken: nil)
            XCTFail("purchase should throw")
        } catch {}
    }
}
