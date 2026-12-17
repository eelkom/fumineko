package com.fumineko.app.billing

import java.time.Duration
import java.time.Instant

/** 기기의 Play 구매 하나에서 단골 판정에 쓰는 것. 상품마다 하나다 */
data class PlayPurchase(
    val productId: String,
    val token: String,
    val purchasedAt: Instant,
    /** 결제가 끝났는가. 편의점 결제처럼 승인을 기다리는 구매는 false다 */
    val paid: Boolean,
    val acknowledged: Boolean,
    /** 다음 결제로 이어지는가. 해지했거나 평생이면 false */
    val renews: Boolean,
    /** 결제 문제로 보류되었거나 사람이 일시정지했는가 */
    val suspended: Boolean = false,
)

/** 지금 단골을 여는 구매 하나. 웹 쪽 `@/platform/billing/service`의 StoreEntitlement와 같은 모양으로 넘긴다 */
data class Entitlement(val productId: String, val token: String, val willRenew: Boolean, val trialEndsAt: Instant?)

/** 구독 혜택 하나. 값은 기간 순서이고 마지막이 계속 갱신되는 가격이다 */
data class SubscriptionOffer(val token: String, val phases: List<Price>) {
    val isFreeTrial get() = phases.size > 1 && phases.first().micros == 0L
}

data class Price(val text: String, val micros: Long, val currency: String)

/** 연간에만 있는 무료 체험의 길이. `packages/contracts`의 DANGOL_TRIAL_DAYS와 같다(웹 테스트가 대조한다) */
const val TRIAL_DAYS = 7L

/**
 * 결제가 끝난 구매가 여는 권한. 해지했지만 기간이 남은 구독과 유예 기간은 열고, 보류와 일시정지는 열지 않는다.
 * 체험 여부와 끝나는 시각은 Play가 기기에 주지 않는다. 이 설치본에서 체험으로 샀다고 적어 둔 토큰만 산 지 7일까지 체험으로 본다.
 * 다시 설치했거나 다른 폰에서 샀으면 짐작하지 않고, 끝나는 시각을 모르는 채로 넘긴다. 셈해서 말하면 유예나 일시정지 때 틀린 날짜가 된다
 */
fun entitlementsOf(purchases: List<PlayPurchase>, boughtOnTrial: Set<String>, now: Instant): List<Entitlement> =
    purchases.filter { it.paid && !it.suspended }.map {
        val trialEnd = it.purchasedAt.plus(Duration.ofDays(TRIAL_DAYS))
        val inTrial = it.token in boughtOnTrial && now.isBefore(trialEnd)
        Entitlement(it.productId, it.token, it.renews, if (inTrial) trialEnd else null)
    }

/** 결제가 끝났는데 아직 승인하지 않은 구매의 토큰. 구매를 읽을 때마다 골라 승인하므로, 실패한 승인은 다음에 다시 한다 */
fun tokensToAcknowledge(purchases: List<PlayPurchase>): List<String> = purchases.filter { it.paid && !it.acknowledged }.map { it.token }.distinct()

enum class PurchaseResult { PURCHASED, CANCELLED, PENDING }

/** Play가 이미 가진 상품이라고 할 때의 결과. 결제를 기다리는 중이면 PENDING이고, 쓸 수 있는 구매가 없으면(보류) null이다 */
fun resultWhenOwned(purchases: List<PlayPurchase>, productId: String): PurchaseResult? {
    val owned = purchases.filter { it.productId == productId }
    return when {
        owned.any { it.paid && !it.suspended } -> PurchaseResult.PURCHASED
        owned.any { !it.paid } -> PurchaseResult.PENDING
        else -> null
    }
}

/** 사거나 보여 줄 혜택. Play는 이 사람이 받을 수 있는 것만 주므로, 무료 체험이 있으면 그것이고 없으면 기본 요금제다 */
fun offerToUse(offers: List<SubscriptionOffer>): SubscriptionOffer? = offers.firstOrNull { it.isFreeTrial } ?: offers.firstOrNull { it.phases.size == 1 }
