"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";

export default function Home() {
  const [orderInput, setOrderInput] = useState("");
  const [nightDate, setNightDate] = useState("");
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    const orderIds = orderInput
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);

    if (!orderIds.length || !nightDate) {
      alert("Please fill all fields");
      return;
    }

    setLoading(true);
    setResult(null);

    const res = await fetch("/api/reschedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderIds, nightDate }),
    });

    const data = await res.json();
    setResult(data);
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-slate-200 flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-2xl"
      >
        <div className="bg-white shadow-2xl rounded-3xl p-8 border border-slate-200">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-slate-800">
              Order Reschedule Tool
            </h1>
            <p className="text-slate-500 text-sm mt-2">
              Automatically reschedule DAY and NIGHT deliveries
            </p>
          </div>

          {/* Order IDs */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Order IDs (comma separated)
            </label>
            <textarea
              className="w-full min-h-[120px] rounded-2xl border border-slate-300 focus:ring-2 focus:ring-slate-900 focus:outline-none p-4 text-sm transition"
              placeholder="ORDER-001-X, ORDER-002-X"
              value={orderInput}
              onChange={(e) => setOrderInput(e.target.value)}
            />
            <p className="text-xs text-slate-400 mt-1">
              Example: ORDER-001-X, ORDER-002-X
            </p>
          </div>

          {/* Night Date */}
          <div className="mb-8">
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Night Delivery Date
            </label>
            <input
              type="date"
              className="w-full rounded-2xl border border-slate-300 focus:ring-2 focus:ring-slate-900 focus:outline-none p-3 text-sm transition"
              value={nightDate}
              onChange={(e) => setNightDate(e.target.value)}
            />
          </div>

          {/* Button */}
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white rounded-2xl py-4 font-semibold transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={18} />
                Processing Orders...
              </>
            ) : (
              "Reschedule Orders"
            )}
          </button>

          {/* Results */}
          {result && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-8 bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm max-h-72 overflow-auto"
            >
              <pre className="whitespace-pre-wrap break-words">
                {JSON.stringify(result, null, 2)}
              </pre>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
