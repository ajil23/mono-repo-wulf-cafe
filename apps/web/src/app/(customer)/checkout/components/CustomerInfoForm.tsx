import { Info, Lightbulb, User, FileText } from "lucide-react";
import { useState } from "react";

interface CustomerInfoFormProps {
  customerName: string;
  onCustomerNameChange: (name: string) => void;
  isSubmitting: boolean;
  onSubmit: (e: React.FormEvent, orderNotes: string) => void;
  hasAutoFilled: boolean;
}

export function CustomerInfoForm({
  customerName,
  onCustomerNameChange,
  isSubmitting,
  onSubmit,
  hasAutoFilled,
}: CustomerInfoFormProps) {
  const [orderNotes, setOrderNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(e, orderNotes.trim());
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-6">
      <div className="flex justify-between items-center mb-4 sm:mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
          Data Pemesan
        </h2>
        {hasAutoFilled && (
          <span className="text-xs sm:text-sm text-green-600 bg-green-50 px-2 sm:px-3 py-1 rounded-full font-medium">
            Data tersimpan
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
        {/* Nama Input */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Nama <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <User className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-gray-400" />
            <input
              type="text"
              value={customerName}
              onChange={(e) => onCustomerNameChange(e.target.value)}
              required
              disabled={isSubmitting}
              className="w-full pl-10 sm:pl-12 pr-3 sm:pr-4 py-2.5 sm:py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#c17f54] focus:border-transparent transition-colors text-gray-900 placeholder-gray-400 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
              placeholder="Masukkan nama pemesan"
            />
          </div>
          {hasAutoFilled && (
            <p className="mt-2 text-xs sm:text-sm text-gray-500 flex items-center gap-1">
              <Lightbulb className="w-4 h-4 text-[#c17f54]" />
              Nama terisi otomatis dari pesanan sebelumnya
            </p>
          )}
        </div>

        {/* Order Notes - Collapsible */}
        <div>
          <button
            type="button"
            onClick={() => setShowNotes(!showNotes)}
            className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-[#c17f54] transition-colors mb-2"
          >
            <FileText className="w-4 h-4" />
            <span>Catatan Pesanan (Opsional)</span>
            <span className="text-xs text-gray-500">
              {showNotes ? "▼" : "▶"}
            </span>
          </button>

          {showNotes && (
            <div className="animate-in slide-in-from-top duration-200">
              <textarea
                value={orderNotes}
                onChange={(e) => {
                  if (e.target.value.length <= 250) {
                    setOrderNotes(e.target.value);
                  }
                }}
                disabled={isSubmitting}
                className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#c17f54] focus:border-transparent transition-colors text-gray-900 placeholder-gray-400 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base resize-none"
                rows={3}
                maxLength={250}
              />
              <div className="flex justify-between items-center mt-2">
                <span className="text-xs text-gray-500">
                  Instruksi umum untuk dapur / penyajian
                </span>
                <span className="text-xs text-gray-500">
                  {orderNotes.length}/250
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Info Text */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 sm:p-4 flex items-start gap-2">
          <Info className="w-6 h-6 text-blue-600 flex-shrink-0 mt-[2px]" />
          <p className="text-xs sm:text-sm text-blue-700">
            Setelah checkout, Anda akan diarahkan ke halaman pembayaran. Stok
            akan direservasi selama 15 menit.
          </p>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting || !customerName.trim()}
          className="w-full bg-[#c17f54] text-white py-3 sm:py-4 rounded-xl font-semibold hover:bg-[#b57049] transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
        >
          {isSubmitting ? "Memproses..." : "Lanjut ke Pembayaran"}
        </button>
      </form>
    </div>
  );
}
