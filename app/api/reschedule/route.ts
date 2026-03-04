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

    if (!orderIds || !nightDate) {
      return NextResponse.json(
        { error: "Missing orderIds or nightDate" },
        { status: 400 }
      );
    }

    // 1️⃣ Call order-search API
    const searchResponse = await fetch(
      `${BASE_URL}/order-search?include=LOCATION`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: getAuthHeader(),
        },
        body: JSON.stringify({
          page: 1,
          size: 50,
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
        }),
      }
    );

    const searchData = await searchResponse.json();
    const orders = searchData.orders || [];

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

      results.push({
        orderId: order.id,
        deliveryType,
        rescheduleDate,
        status: res.ok ? "SUCCESS" : "FAILED",
      });
    }

    return NextResponse.json({ success: true, results });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}