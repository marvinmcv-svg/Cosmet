import { canonicalDestination, canonicalSearchPath, canonicalShopPath, isAutomatedAgent, normalizeQuery } from "../src/lib/crawl-guard";
import { estimateRequestUsd, toMicros, usageUsd } from "../src/lib/chat-limit";

function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
}

const shop = canonicalShopPath("/tienda", { pagina: "99", q: "  Chanel   N°5  ", foo: "1", min: "50", max: "100", ofertas: "1" });
assert(shop === "/tienda?q=chanel+n%C2%B05&ofertas=1&min=50&max=100&pagina=10", `shop canonical: ${shop}`);
assert(canonicalShopPath("/tienda", { pagina: "1" }) === "/tienda", "page 1 omitted");
assert(canonicalShopPath("/tienda", { min: "1", max: "2" }) === "/tienda", "unknown price dropped");
assert(canonicalShopPath("/marcas/chanel", { marca: "dior", orden: "precio-asc" }) === "/marcas/chanel?orden=precio-asc", "brand path drops marca");
assert(canonicalShopPath("/tienda", { marca: "chanel" }) === "/tienda?marca=chanel", "known brand kept");
assert(canonicalShopPath("/tienda", { marca: "not-a-real-brand" }) === "/tienda", "unknown brand dropped");
assert(canonicalDestination("/producto/foo", { utm_source: "x" }) === "/producto/foo", "product query stripped");
assert(canonicalDestination("/tienda", { ofertas: "1" }) === null, "already canonical");
assert(canonicalSearchPath({ q: "Dior", limit: "8" }) === "/api/search?q=dior&limit=8", "search keeps limit 8");
assert(canonicalSearchPath({ q: "Dior", limit: "12", extra: "1" }) === "/api/search?q=dior", "default limit omitted");
assert(canonicalSearchPath({ q: "a" }) === "/api/search", "short query dropped");
assert(normalizeQuery("@@@") === undefined, "symbols are not a query");
assert(isAutomatedAgent("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"), "googlebot");
assert(isAutomatedAgent(""), "empty ua");
assert(!isAutomatedAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"), "chrome is not a bot");
assert(!isAutomatedAgent("Mozilla/5.0 Playwright"), "playwright browser token is not a crawler by itself");

const usd = estimateRequestUsd(4000, { inputUsdPerMTok: 1, outputUsdPerMTok: 5 });
assert(usd > 0.01 && usd < 1, `reserve looks like haiku-class pennies, got ${usd}`);
assert(toMicros(0.0000001) === 1, "micros floor");
assert(usageUsd({ input_tokens: 1_000_000, output_tokens: 0 }, { inputUsdPerMTok: 1, outputUsdPerMTok: 5 }) === 1, "input price");

const again = canonicalShopPath("/tienda/fragancias", { q: "chanel n°5", ofertas: "1", min: "50", max: "100", pagina: "10" });
assert(again === shop.replace("/tienda?", "/tienda/fragancias?"), `idempotent shape: ${again}`);
console.log("guards ok");
