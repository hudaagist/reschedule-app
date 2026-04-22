import { NextRequest, NextResponse } from "next/server";

const BASE_URL =
  "https://lily-pre-prod.locus-api.com/oms/v1/client/nestle-uae-oiq";

function getAuthHeader() {
  const username = process.env.LOCUS_USERNAME!;
  const password = process.env.LOCUS_PASSWORD!;
  const encoded = Buffer.from(`${username}:${password}`).toString("base64");
  return `Basic ${encoded}`;
}

function addOneDay(dateString: string) {
  const date = new Date(dateString);
  date.setDate(date.getDate() + 1);
  return date.toISOString().split("T")[0];
}

export async function POST(req: NextRequest) {
  try {
    const { orderIds, nightDate } = await req.json();
    console.log("[reschedule] incoming request — orderIds:", orderIds, "nightDate:", nightDate);

    if (!orderIds || !nightDate) {
      return NextResponse.json(
        { error: "Missing orderIds or nightDate" },
        { status: 400 }
      );
    }

    // 1️⃣ Call order-search API across pages 1–5 in parallel
    const PAGES = 5;
    const searchBody = (page: number) =>
      JSON.stringify({
        page,
        size: 100,
        filters: [
          {
            name: "orderStatus",
            operation: "EQUALS",
            values: ["OPEN"],
            allowEmptyOrNull: false,
            caseSensitive: false,
          },
          {
            name: "id",
            operation: "EQUALS",
            values: orderIds,
            allowEmptyOrNull: false,
            caseSensitive: false,
          },
        ],
      });

    console.log("[reschedule] fetching pages 1–5 from order-search...");
    const pageResponses = await Promise.all(
      Array.from({ length: PAGES }, async (_, i) => {
        const page = i + 1;
        const res = await fetch(`${BASE_URL}/order-search?include=LOCATION`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: getAuthHeader(),
          },
          body: searchBody(page),
        });
        const data = await res.json();
        console.log(`[reschedule] page ${page} — status: ${res.status}, orders: ${data.orders?.length ?? 0}`, !res.ok ? data : "");
        return data;
      })
    );

    const orders = pageResponses.flatMap((data) => data.orders ?? []);
    console.log("[reschedule] total orders found:", orders.length);

    const results = [];

    for (const order of orders) {
      const deliveryType =
        order.location?.customProperties?.DELIVERY || "";

      const rescheduleDate =
        deliveryType === "NIGHT"
          ? nightDate
          : addOneDay(nightDate);

      // 2️⃣ Call reschedule API
      const res = await fetch(
        `${BASE_URL}/order/${order.id}/reschedule`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: getAuthHeader(),
          },
          body: JSON.stringify({
            customerRescheduleRequest: {
              rescheduleDate,
            },
          }),
        }
      );

      const resBody = await res.json().catch(() => null);
      console.log(`[reschedule] order ${order.id} — status: ${res.status}`, res.ok ? "" : resBody);

      results.push({
        orderId: order.id,
        deliveryType,
        rescheduleDate,
        status: res.ok ? "SUCCESS" : "FAILED",
        error: res.ok ? undefined : resBody,
      });
    }

    console.log("[reschedule] done. results:", results);
    return NextResponse.json({ success: true, results });
  } catch (error: any) {
    console.error("[reschedule] unexpected error:", error);
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}