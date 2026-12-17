package com.fumineko.app

import com.fumineko.app.billing.PlayPurchase
import com.fumineko.app.billing.Price
import com.fumineko.app.billing.PurchaseResult
import com.fumineko.app.billing.SubscriptionOffer
import com.fumineko.app.billing.entitlementsOf
import com.fumineko.app.billing.offerToUse
import com.fumineko.app.billing.resultWhenOwned
import com.fumineko.app.billing.tokensToAcknowledge
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.Instant

class DangolRulesTest {
    private val bought = Instant.parse("2026-12-17T03:00:00Z")
    private val trialEnd = Instant.parse("2026-12-24T03:00:00Z")

    private fun purchase(plan: String = "yearly", paid: Boolean = true, renews: Boolean = true) =
        PlayPurchase("com.fumineko.app.dangol.$plan", "token", bought, paid, acknowledged = true, renews)

    private fun read(purchase: PlayPurchase, now: Instant = bought, onTrial: Set<String> = emptySet()) =
        entitlementsOf(listOf(purchase), onTrial, now).singleOrNull()

    @Test
    fun `AC-2 승인을 기다리는 구매는 단골이 아니다`() {
        assertNull(read(purchase(paid = false)))
    }

    @Test
    fun `AC-4 해지했지만 구매 목록에 있는 구독은 이어지지 않는 단골이다`() {
        assertEquals(false, read(purchase(renews = false))?.willRenew)
        assertEquals(true, read(purchase())?.willRenew)
    }

    @Test
    fun `AC-4 보류되었거나 일시정지한 구독은 단골이 아니다`() {
        assertNull(read(purchase().copy(suspended = true)))
    }

    @Test
    fun `AC-3 결제가 끝났는데 승인하지 않은 구매만 토큰마다 한 번 승인한다`() {
        val unacknowledged = purchase().copy(acknowledged = false)
        val waiting = unacknowledged.copy(token = "waiting", paid = false)
        assertEquals(listOf("token"), tokensToAcknowledge(listOf(unacknowledged, unacknowledged, waiting, purchase().copy(token = "done"))))
    }

    @Test
    fun `AC-2 이미 가진 상품이면 결제가 끝났는지 기다리는지로 가르고, 보류 중이면 산 것이 아니다`() {
        val id = purchase().productId
        assertEquals(PurchaseResult.PURCHASED, resultWhenOwned(listOf(purchase()), id))
        assertEquals(PurchaseResult.PENDING, resultWhenOwned(listOf(purchase(paid = false)), id))
        assertNull(resultWhenOwned(listOf(purchase().copy(suspended = true)), id))
        assertNull(resultWhenOwned(listOf(purchase("monthly")), id))
    }

    @Test
    fun `AC-9 이 설치본에서 체험으로 산 연간은 7일 동안 체험이고 끝나는 시각을 안다`() {
        val onTrial = setOf("token")
        assertEquals(trialEnd, read(purchase(), onTrial = onTrial)?.trialEndsAt)
        assertEquals(trialEnd, read(purchase(), trialEnd.minusMillis(1), onTrial)?.trialEndsAt)
        assertNull(read(purchase(), trialEnd, onTrial)?.trialEndsAt)
    }

    @Test
    fun `AC-9 체험으로 샀다고 적어 두지 않은 연간과 월간과 평생은 끝나는 시각을 짐작하지 않는다`() {
        assertNull(read(purchase())?.trialEndsAt)
        assertNull(read(purchase("monthly"))?.trialEndsAt)
        assertNull(read(purchase("lifetime", renews = false))?.trialEndsAt)
    }

    @Test
    fun `AC-1 받을 수 있는 무료 체험이 있으면 그것을, 없으면 기본 요금제를 쓴다`() {
        val price = Price("₩39,000", 39_000_000_000, "KRW")
        val base = SubscriptionOffer("base", listOf(price))
        val trial = SubscriptionOffer("trial", listOf(Price("무료", 0, "KRW"), price))
        assertEquals(trial, offerToUse(listOf(base, trial)))
        assertEquals(base, offerToUse(listOf(base)))
        assertNull(offerToUse(emptyList()))
    }

    @Test
    fun `AC-1 우리가 모르는 할인 혜택은 쓰지 않는다`() {
        val price = Price("₩39,000", 39_000_000_000, "KRW")
        val discount = SubscriptionOffer("discount", listOf(Price("₩10,000", 10_000_000_000, "KRW"), price))
        assertEquals("base", offerToUse(listOf(discount, SubscriptionOffer("base", listOf(price))))?.token)
    }
}
