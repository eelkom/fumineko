package com.fumineko.app.billing

import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.util.UUID

/**
 * 단골 결제를 Google Play로 하는 자체 플러그인. 이름과 메서드는 iOS의 StoreKit 플러그인과 같고, 웹 화면은 `@/platform/billing/service`로만 부른다.
 * Play는 앱 밖의 변화(갱신, 해지, 환불)를 알려 주지 않으므로 앱으로 돌아올 때마다 구매를 다시 읽고 달라졌으면 알린다
 */
@CapacitorPlugin(name = "FuminekoBilling")
class FuminekoBillingPlugin : Plugin() {
    private lateinit var store: PlayStore

    /** 웹에 마지막으로 준 권한. 아직 준 적이 없으면 null */
    private var last: List<Entitlement>? = null

    override fun load() {
        store = PlayStore(context) { notifyIfChanged() }
    }

    override fun handleOnResume() {
        super.handleOnResume()
        if (last != null) notifyIfChanged()
    }

    override fun handleOnDestroy() {
        store.close()
        super.handleOnDestroy()
    }

    private fun notifyIfChanged() = store.entitlements { read ->
        val list = read.getOrNull() ?: return@entitlements
        if (list == last) return@entitlements
        notifyListeners("entitlementsChanged", payload(list))
    }

    /** 권한을 웹이 받는 모양으로 바꾸고, 준 것으로 적어 둔다 */
    private fun payload(list: List<Entitlement>): JSObject {
        last = list
        val items = list.map {
            JSObject().put("productId", it.productId).put("purchaseToken", it.token).put("isTrial", it.trialEndsAt != null).put("willRenew", it.willRenew).apply {
                it.trialEndsAt?.let { end -> put("expiresAt", end.toString()) }
            }
        }
        return JSObject().put("entitlements", JSArray(items))
    }

    @PluginMethod
    fun products(call: PluginCall) {
        val ids = call.getArray("ids")?.toList<String>() ?: return call.reject("ids is required")
        store.products(ids) { found ->
            found.fold({ list -> call.resolve(JSObject().put("products", JSArray(list.map(::productJson)))) }, { call.reject("products failed: ${it.message}") })
        }
    }

    private fun productJson(product: StoreProduct) = JSObject()
        .put("id", product.id)
        .put("displayPrice", product.price.text)
        .put("price", product.price.micros / 1_000_000.0)
        .put("currencyCode", product.price.currency)
        // Play는 이 사람이 받을 수 있는 혜택만 준다
        .put("introFree", product.freeTrial)
        .put("trialEligible", product.freeTrial)

    @PluginMethod
    fun entitlements(call: PluginCall) = answer(call, "entitlements")

    /** 구매 복원. Play는 기기의 구매를 늘 최신으로 두므로 다시 읽기만 한다 */
    @PluginMethod
    fun restore(call: PluginCall) = answer(call, "restore")

    private fun answer(call: PluginCall, what: String) {
        store.entitlements { read -> read.fold({ call.resolve(payload(it)) }, { call.reject("$what failed: ${it.message}") }) }
    }

    @PluginMethod
    fun purchase(call: PluginCall) {
        val id = call.getString("id") ?: return call.reject("id is required")
        val accountId = call.getString("appAccountToken")
        if (accountId != null && runCatching { UUID.fromString(accountId) }.isFailure) return call.reject("appAccountToken must be a UUID")
        store.purchase(activity, id, accountId) { done ->
            done.onFailure { call.reject("purchase failed: ${it.message}") }
            done.onSuccess { result ->
                store.entitlements { read ->
                    read.fold({ call.resolve(payload(it).put("result", result.name.lowercase())) }, { call.reject("purchase failed: ${it.message}") })
                }
            }
        }
    }
}
