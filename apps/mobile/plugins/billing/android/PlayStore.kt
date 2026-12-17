package com.fumineko.app.billing

import android.app.Activity
import android.content.Context
import android.os.Handler
import android.os.Looper
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClient.BillingResponseCode
import com.android.billingclient.api.BillingClient.ProductType
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import java.time.Instant

/** 스토어에 묻지 못했거나 결제하지 못했다. code는 Play의 응답 번호다 */
class PlayFailure(what: String, code: Int) : Exception("play $what $code")

/** 파는 상품 하나. offerToken은 살 때 그대로 쓴다 */
data class StoreProduct(val id: String, val price: Price, val freeTrial: Boolean)

/**
 * Google Play 결제(ADR 0024). 상품을 묻고, 사고, 기기의 구매를 읽고, 결제가 끝난 구매를 승인한다.
 * 상태는 모두 메인 스레드에서만 바꾸고, 콜백도 메인 스레드에서 부른다. onChanged는 앱이 사는 중이 아닐 때 끝난 결제(승인 대기 뒤)를 알린다
 */
class PlayStore(context: Context, private val onChanged: () -> Unit) {
    private val main = Handler(Looper.getMainLooper())
    private val memory = context.getSharedPreferences("fumineko.billing", Context.MODE_PRIVATE)
    private val client = BillingClient.newBuilder(context.applicationContext)
        .setListener { result, purchases -> main.post { onPurchases(result, purchases.orEmpty()) } }
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .build()
    private val waiting = mutableListOf<(BillingResult) -> Unit>()
    private var buying: Buying? = null

    private class Buying(val productId: String, val onTrial: Boolean, val done: (Result<PurchaseResult>) -> Unit)

    /**
     * 연결된 뒤에 부른다. 여러 곳이 함께 기다려도 연결은 한 번만 건다. 끊기면 다음 질문이 다시 연결한다.
     * 라이브러리의 자동 재연결은 켜지 않는다. 켜면 연결 전에도 isReady가 true라 기다리지 않고 묻게 되고,
     * 질문마다 작업 스레드를 하나씩 잡은 채 연결을 기다린다. 스레드는 코어 수만큼이라 코어가 적은 기기에서는 연결이 끝나지 못한다
     */
    private fun connected(done: (BillingResult?) -> Unit) {
        main.post { connect(done) }
    }

    private fun connect(done: (BillingResult?) -> Unit) {
        if (client.isReady) return done(null)
        waiting += { result -> done(result.takeIf { it.responseCode != BillingResponseCode.OK }) }
        if (waiting.size > 1) return
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                main.post { settle(result) }
            }

            override fun onBillingServiceDisconnected() {
                val lost = BillingResult.newBuilder().setResponseCode(BillingResponseCode.SERVICE_DISCONNECTED).build()
                main.post { settle(lost) }
            }
        })
    }

    private fun settle(result: BillingResult) {
        val callers = waiting.toList()
        waiting.clear()
        callers.forEach { it(result) }
    }

    fun products(ids: List<String>, done: (Result<List<StoreProduct>>) -> Unit) = details(ids) { found ->
        done(found.map { list -> list.mapNotNull(::productOf) })
    }

    /** 구독과 일회성 상품은 한 번에 물을 수 없어 차례로 묻는다. 어느 쪽에도 없는 상품은 빠진다 */
    private fun details(ids: List<String>, done: (Result<List<ProductDetails>>) -> Unit) = connected { failure ->
        if (failure != null) return@connected done(failed("connect", failure))
        detailsOf(ids, ProductType.SUBS) { subs ->
            subs.onFailure { done(Result.failure(it)) }
            subs.onSuccess { first -> detailsOf(ids, ProductType.INAPP) { rest -> done(rest.map { first + it }) } }
        }
    }

    private fun detailsOf(ids: List<String>, type: String, done: (Result<List<ProductDetails>>) -> Unit) {
        val wanted = ids.map { QueryProductDetailsParams.Product.newBuilder().setProductId(it).setProductType(type).build() }
        client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(wanted).build()) { result, found ->
            main.post { done(if (result.isOk) Result.success(found.productDetailsList) else failed("products", result)) }
        }
    }

    /** 지금 기기의 구매. 결제가 끝났는데 승인하지 않은 것은 승인한다. 실패하면 다음에 읽을 때 다시 한다 */
    fun entitlements(done: (Result<List<Entitlement>>) -> Unit) = readPurchases { read ->
        done(read.map { all ->
            tokensToAcknowledge(all).forEach(::acknowledge)
            entitlementsOf(all, onTrial(), Instant.now())
        })
    }

    private fun readPurchases(done: (Result<List<PlayPurchase>>) -> Unit) = connected { failure ->
        if (failure != null) return@connected done(failed("connect", failure))
        purchasesOf(ProductType.SUBS) { subs ->
            subs.onFailure { done(Result.failure(it)) }
            subs.onSuccess { first -> purchasesOf(ProductType.INAPP) { rest -> done(rest.map { first + it }) } }
        }
    }

    private fun purchasesOf(type: String, done: (Result<List<PlayPurchase>>) -> Unit) {
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(type).build()) { result, list ->
            main.post { done(if (result.isOk) Result.success(list.flatMap(::purchasesIn)) else failed("purchases", result)) }
        }
    }

    private fun acknowledge(token: String) {
        client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(token).build()) {}
    }

    /** 산다. 로그인했으면 계정 id를 실어 서버가 그 계정의 구매인지 본다. 결제 창이 닫힐 때까지 기다린다 */
    fun purchase(activity: Activity, id: String, accountId: String?, done: (Result<PurchaseResult>) -> Unit) = details(listOf(id)) { found ->
        found.onFailure { done(Result.failure(it)) }
        found.onSuccess { list ->
            val detail = list.firstOrNull() ?: return@onSuccess done(Result.failure(PlayFailure("product missing", BillingResponseCode.ITEM_UNAVAILABLE)))
            if (buying != null) return@onSuccess done(Result.failure(PlayFailure("busy", BillingResponseCode.DEVELOPER_ERROR)))
            val offer = offerToUse(offersOf(detail))
            val product = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(detail).apply { offer?.let { setOfferToken(it.token) } }.build()
            val flow = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(product)).apply { accountId?.let(::setObfuscatedAccountId) }.build()
            buying = Buying(id, onTrial = offer?.isFreeTrial == true, done)
            val launched = client.launchBillingFlow(activity, flow)
            if (!launched.isOk) onPurchases(launched, emptyList())
        }
    }

    /** 결제 창의 결과나, 앱이 켜진 동안 끝난 승인 대기 결제 */
    private fun onPurchases(result: BillingResult, purchases: List<Purchase>) {
        val current = buying
        buying = null
        if (current == null) {
            if (result.isOk) onChanged()
            return
        }
        if (current.onTrial && purchases.isNotEmpty()) {
            memory.edit().putStringSet(ON_TRIAL, onTrial() + purchases.map { it.purchaseToken }).apply()
        }
        if (result.responseCode == BillingResponseCode.ITEM_ALREADY_OWNED) {
            return readPurchases { read -> current.done(read.mapCatching { resultWhenOwned(it, current.productId) ?: throw PlayFailure("purchase", result.responseCode) }) }
        }
        current.done(
            when (result.responseCode) {
                BillingResponseCode.OK ->
                    Result.success(if (purchases.isNotEmpty() && purchases.none { it.purchaseState == Purchase.PurchaseState.PURCHASED }) PurchaseResult.PENDING else PurchaseResult.PURCHASED)
                BillingResponseCode.USER_CANCELED -> Result.success(PurchaseResult.CANCELLED)
                else -> failed("purchase", result)
            },
        )
    }

    fun close() = client.endConnection()

    /** 이 설치본에서 체험으로 산 구독의 토큰. Play가 알려 주지 않아 살 때 적어 둔다 */
    private fun onTrial(): Set<String> = memory.getStringSet(ON_TRIAL, null).orEmpty()

    private fun purchasesIn(purchase: Purchase) = purchase.productsList.map {
        PlayPurchase(
            productId = it.productId,
            token = purchase.purchaseToken,
            purchasedAt = Instant.ofEpochMilli(purchase.purchaseTime),
            paid = purchase.purchaseState == Purchase.PurchaseState.PURCHASED,
            acknowledged = purchase.isAcknowledged,
            renews = it.isAutoRenewing == true,
            suspended = purchase.isSuspended,
        )
    }

    private fun offersOf(detail: ProductDetails): List<SubscriptionOffer> = detail.subscriptionOfferDetails.orEmpty().map { offer ->
        SubscriptionOffer(offer.offerToken, offer.pricingPhases.pricingPhaseList.map { Price(it.formattedPrice, it.priceAmountMicros, it.priceCurrencyCode) })
    }

    private fun productOf(detail: ProductDetails): StoreProduct? {
        detail.oneTimePurchaseOfferDetails?.let { return StoreProduct(detail.productId, Price(it.formattedPrice, it.priceAmountMicros, it.priceCurrencyCode), freeTrial = false) }
        val offer = offerToUse(offersOf(detail)) ?: return null
        return StoreProduct(detail.productId, offer.phases.last(), offer.isFreeTrial)
    }

    private val BillingResult.isOk get() = responseCode == BillingResponseCode.OK

    private fun <T> failed(what: String, result: BillingResult): Result<T> = Result.failure(PlayFailure(what, result.responseCode))

    private companion object {
        const val ON_TRIAL = "boughtOnTrial"
    }
}
