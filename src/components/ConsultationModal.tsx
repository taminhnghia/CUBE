import { CheckCircle2, CreditCard, Lock, Printer, QrCode, Building2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { BookingRecord, Locale } from '../types.ts';
import { formatMoney } from '../utils/i18n.ts';

interface ConsultationModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
  onBookingCreated: (booking: BookingRecord) => void;
}

const PACKAGES = [
  {
    id: 'discovery' as const,
    priceVnd: 15000000,
    vi: { name: 'Khảo sát & Định hướng', desc: 'Phân tích hiện trạng, concept bố trí công năng và báo giá sơ bộ.' },
    en: { name: 'Site Study & Brief', desc: 'Site survey, spatial zoning program, and preliminary cost envelope.' },
    ja: { name: '現地調査・基本構想', desc: '敷地分析、ゾーニング計画、概算コスト試算。' },
  },
  {
    id: 'concept3d' as const,
    priceVnd: 45000000,
    vi: { name: 'Concept 3D & Web AR', desc: 'Phối cảnh 3D tương tác, bảng vật liệu thực tế và trải nghiệm AR.' },
    en: { name: '3D Concept & Web AR', desc: 'Interactive 3D pavilion model, live material palette, and browser AR.' },
    ja: { name: '3Dコンセプト・Web AR', desc: '対話型3Dモデル、建材仕様書、ブラウザAR確認。' },
  },
  {
    id: 'fullbim' as const,
    priceVnd: 95000000,
    vi: { name: 'Triển khai BIM trọn gói', desc: 'Đặt cọc khởi động hồ sơ kỹ thuật thi công, CAD DXF và giám sát.' },
    en: { name: 'Full BIM Retainer', desc: 'Priority deposit for construction documentation, CAD DXF, and MEP coordination.' },
    ja: { name: 'BIM実施設計契約', desc: '施工図、CAD DXF、設備調整までの一貫設計着手金。' },
  },
];

export function ConsultationModal({ open, locale, onClose, onBookingCreated }: ConsultationModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [projectType, setProjectType] = useState('Private Villa');
  const [areaSqm, setAreaSqm] = useState(320);
  const [packageId, setPackageId] = useState<'discovery' | 'concept3d' | 'fullbim'>('concept3d');
  const [paymentMethod, setPaymentMethod] = useState<'vietqr' | 'card' | 'bank_transfer'>('vietqr');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<BookingRecord | null>(null);

  if (!open) return null;

  const selectedPkg = PACKAGES.find((p) => p.id === packageId) ?? PACKAGES[1];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !email.trim() || !email.includes('@')) {
      setError(locale === 'vi' ? 'Vui lòng nhập họ tên và email hợp lệ.' : 'Please enter a valid name and email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          projectType,
          areaSqm: Number(areaSqm) || 280,
          packageId,
          paymentMethod,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Booking failed.');
      setReceipt(data.booking);
      onBookingCreated(data.booking);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to process reservation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#F6F5F2] dark:bg-[#111316] border border-black/15 dark:border-white/15 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-black/10 dark:border-white/10">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#141517] dark:text-[#F2F2EF]">
              {locale === 'vi' ? 'Đặt lịch tư vấn & Tạm ứng trực tuyến' : locale === 'ja' ? '設計相談・オンライン予約' : 'Book Consultation & Deposit'}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#9A6E3A] dark:text-[#C89B63]" />
              <span>{locale === 'vi' ? 'Mô phỏng xác nhận thanh toán bảo mật TLS (không trừ tiền thực)' : 'Simulated encrypted checkout receipt — no real charge'}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 flex items-center justify-center border border-black/10 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {receipt ? (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-3 p-4 bg-white dark:bg-[#141619] border border-black/10 dark:border-white/10">
              <CheckCircle2 className="w-6 h-6 text-[#9A6E3A] dark:text-[#C89B63] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-semibold text-[#141517] dark:text-[#F2F2EF]">
                  {locale === 'vi' ? 'Đã xác nhận hồ sơ đặt tư vấn' : locale === 'ja' ? '予約が確定しました' : 'Consultation Reserved'}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 font-mono">
                  REF: {receipt.reference} · {new Date(receipt.createdAt).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] p-5">
              <div>
                <div className="text-xs text-neutral-500">Client</div>
                <div className="font-medium mt-0.5">{receipt.name}</div>
                <div className="text-xs text-neutral-500">{receipt.email}</div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">Scope</div>
                <div className="font-medium mt-0.5">{receipt.projectType} · {receipt.areaSqm} m²</div>
                <div className="text-xs text-neutral-500 uppercase">{receipt.paymentMethod}</div>
              </div>
              <div className="col-span-2 pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-between">
                <span className="text-xs text-neutral-500">Deposit Amount</span>
                <span className="font-mono text-lg font-semibold tabular-nums text-[#9A6E3A] dark:text-[#C89B63]">
                  {formatMoney(receipt.depositVnd, locale)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#141517] dark:bg-[#F2F2EF] text-white dark:text-[#141517] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{locale === 'vi' ? 'In hóa đơn tạm ứng' : 'Print Receipt'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setReceipt(null);
                  onClose();
                }}
                className="px-4 py-2.5 text-xs font-medium border border-black/15 dark:border-white/20 cursor-pointer"
              >
                {locale === 'vi' ? 'Hoàn tất' : 'Done'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-2">
                {locale === 'vi' ? 'Chọn gói khởi động' : locale === 'ja' ? 'パッケージ選択' : 'Engagement Tier'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {PACKAGES.map((pkg) => {
                  const active = pkg.id === packageId;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setPackageId(pkg.id)}
                      className={`text-left p-3.5 border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#9A6E3A] bg-white dark:bg-white/6'
                          : 'border-black/10 dark:border-white/10 bg-white/60 dark:bg-[#141619] hover:border-black/25 dark:hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#141517] dark:text-[#F2F2EF]">
                        {pkg[locale].name}
                      </div>
                      <div className="font-mono text-xs tabular-nums text-[#9A6E3A] dark:text-[#C89B63] mt-1">
                        {formatMoney(pkg.priceVnd, locale)}
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1.5 leading-snug">
                        {pkg[locale].desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                  {locale === 'vi' ? 'Họ và tên *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nguyễn Hoàng Minh"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141619] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#9A6E3A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="client@domain.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141619] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#9A6E3A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                  {locale === 'vi' ? 'Số điện thoại' : 'Phone'}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+84 90 123 4567"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141619] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#9A6E3A]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                    {locale === 'vi' ? 'Loại công trình' : 'Project Type'}
                  </label>
                  <select
                    value={projectType}
                    onChange={(e) => setProjectType(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#141619] border border-black/15 dark:border-white/15"
                  >
                    <option value="Private Villa">Villa</option>
                    <option value="Penthouse Interior">Penthouse</option>
                    <option value="Boutique Hotel">Hotel / Resort</option>
                    <option value="High-Rise Tower">High-Rise</option>
                    <option value="Flagship Office">Office Studio</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                    {locale === 'vi' ? 'Diện tích (m²)' : 'Area (m²)'}
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={50000}
                    value={areaSqm}
                    onChange={(e) => setAreaSqm(Number(e.target.value))}
                    className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white dark:bg-[#141619] border border-black/15 dark:border-white/15"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-2">
                {locale === 'vi' ? 'Phương thức xác nhận' : 'Payment Method'}
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: 'vietqr' as const, label: 'VietQR', Icon: QrCode },
                  { id: 'card' as const, label: 'Card / Visa', Icon: CreditCard },
                  { id: 'bank_transfer' as const, label: 'Wire Transfer', Icon: Building2 },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaymentMethod(id)}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-medium border transition-colors cursor-pointer ${
                      paymentMethod === id
                        ? 'border-[#9A6E3A] bg-[#9A6E3A] text-white'
                        : 'border-black/15 dark:border-white/15 bg-white dark:bg-[#141619] text-[#141517] dark:text-[#F2F2EF]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="whitespace-nowrap">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                {locale === 'vi' ? 'Ghi chú phong cách & tiến độ' : 'Brief & Timeline Notes'}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={locale === 'vi' ? 'Ưu tiên vật liệu tự nhiên, ánh sáng gián tiếp...' : 'Natural travertine, quiet acoustic rooms, Q2 2027 handover...'}
                className="w-full px-3.5 py-2 text-sm bg-white dark:bg-[#141619] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#9A6E3A]"
              />
            </div>

            {error && (
              <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
            )}

            <div className="pt-3 border-t border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[11px] text-neutral-500">{locale === 'vi' ? 'Mức tạm ứng giữ lịch' : 'Reservation Deposit'}</div>
                <div className="font-mono text-lg font-semibold tabular-nums text-[#141517] dark:text-[#F2F2EF]">
                  {formatMoney(selectedPkg.priceVnd, locale)}
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 text-xs font-semibold bg-[#141517] dark:bg-[#C89B63] text-white dark:text-[#141517] hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap cursor-pointer"
              >
                {submitting
                  ? locale === 'vi' ? 'Đang xử lý...' : 'Confirming...'
                  : locale === 'vi' ? 'Xác nhận đặt tư vấn' : 'Confirm Reservation'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
