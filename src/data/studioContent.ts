import type { Locale, LocalizedList, LocalizedText } from '../types.ts';

export interface StudioLeader {
  id: string;
  monogram: string;
  name: string;
  role: LocalizedText;
  years: number;
  specialty: LocalizedText;
  credentials: string;
  accent: string;
}

export interface InvestmentTier {
  id: string;
  code: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  priceRange: Record<Locale, string>;
  unit: LocalizedText;
  duration: LocalizedText;
  recommended?: boolean;
  includes: LocalizedList;
}

export interface PartnerBrand {
  name: string;
  category: LocalizedText;
  origin: string;
}

export interface TestimonialItem {
  id: string;
  quote: LocalizedText;
  author: string;
  projectLabel: LocalizedText;
  year: number;
  areaSqm: number;
}

export interface AwardItem {
  year: string;
  title: LocalizedText;
  org: string;
}

export interface FaqItem {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
}

export const STUDIO_LEADERS: StudioLeader[] = [
  {
    id: 'lead-quan',
    monogram: 'MQ',
    name: 'KTS. Nguyễn Minh Quân',
    role: {
      vi: 'Đồng sáng lập · Giám đốc Thiết kế',
      en: 'Co-Founder · Design Director',
      ja: '共同創業者・デザインディレクター',
    },
    years: 14,
    specialty: {
      vi: 'Biệt thự đương đại, ngôn ngữ tối giản & thông gió nhiệt đới',
      en: 'Contemporary villas, restrained modernism & tropical airflow',
      ja: '現代ヴィラ・ミニマリズム・熱帯パッシブ換気',
    },
    credentials: 'M.Arch · ĐH Kiến trúc TP.HCM',
    accent: '#D4551A',
  },
  {
    id: 'lead-thao',
    monogram: 'TT',
    name: 'KTS. Trần Thu Thảo',
    role: {
      vi: 'Trưởng phòng Nội thất & Vật liệu',
      en: 'Head of Interior & Materials',
      ja: 'インテリア・マテリアル統括',
    },
    years: 11,
    specialty: {
      vi: 'Bề mặt đá tự nhiên, gỗ óc chó, ánh sáng kiến trúc & acoustic',
      en: 'Natural stone surfaces, walnut millwork, Kelvin lighting & acoustics',
      ja: '天然石・ウォールナット造作・建築照明設計',
    },
    credentials: 'BA Interior · Interior Guild VN',
    accent: '#B8935A',
  },
  {
    id: 'lead-khang',
    monogram: 'GK',
    name: 'KS. Lê Gia Khang',
    role: {
      vi: 'Giám đốc Kỹ thuật & BIM',
      en: 'Technical & BIM Director',
      ja: '技術・BIMディレクター',
    },
    years: 13,
    specialty: {
      vi: 'Kết cấu console nhịp lớn, đồng bộ MEP & dự toán khối lượng BOQ',
      en: 'Long-span cantilevers, MEP coordination & precise BOQ engineering',
      ja: '大スパン片持ち構造・設備統合・積算管理',
    },
    credentials: 'PE Structural · ĐH Bách Khoa',
    accent: '#2D4A53',
  },
  {
    id: 'lead-vy',
    monogram: 'TV',
    name: 'KTS. Phạm Tường Vy',
    role: {
      vi: 'Quản lý Dự án & Thi công',
      en: 'Project & Construction Lead',
      ja: 'プロジェクト・施工統括',
    },
    years: 9,
    specialty: {
      vi: 'Kiểm soát chất lượng công trường, nhật ký số & bàn giao trọn gói',
      en: 'Site QA/QC, digital construction logs & turnkey handover',
      ja: '現場品質管理・デジタル工程記録・一括引渡し',
    },
    credentials: 'PMP · Design & Build Certified',
    accent: '#4A5260',
  },
];

export const INVESTMENT_TIERS: InvestmentTier[] = [
  {
    id: 'tier-arch',
    code: '01',
    title: {
      vi: 'Thiết kế Kiến trúc',
      en: 'Architectural Design',
      ja: '建築設計',
    },
    subtitle: {
      vi: 'Phù hợp gia chủ cần hồ sơ ý tưởng & kỹ thuật thi công chuẩn mực.',
      en: 'For clients seeking concept massing and full permit-ready documentation.',
      ja: '基本構想から実施設計図書まで必要な方向け。',
    },
    priceRange: {
      vi: '280.000 – 380.000 ₫',
      en: '$11 – $15',
      ja: '¥1,700 – ¥2,300',
    },
    unit: { vi: '/ m² sàn', en: '/ sqm floor', ja: '/ ㎡' },
    duration: { vi: '30 – 45 ngày', en: '30 – 45 days', ja: '30〜45日' },
    includes: {
      vi: [
        'Khảo sát hiện trạng & phân tích nắng – gió – phong thủy',
        'Mặt bằng công năng & mô hình 3D xoay trực quan trên web',
        'Phối cảnh ngoại thất ngày / đêm độ phân giải cao',
        'Hồ sơ kỹ thuật thi công Kiến trúc – Kết cấu – MEP',
        'Hỗ trợ giám sát tác giả 04 đợt trọng yếu',
      ],
      en: [
        'Site survey with solar, wind & spatial circulation analysis',
        'Floor plan zoning & browser-interactive 3D massing model',
        'High-resolution daylight and twilight exterior renders',
        'Permit & construction drawings (Arch, Structural, MEP)',
        'Four key milestone site authorship reviews',
      ],
      ja: [
        '現地調査および日照・通風・動線分析',
        '平面計画とブラウザ3Dボリューム確認',
        '高解像度昼景・夜景パース作成',
        '建築・構造・設備の実施設計図書一式',
        '主要工程での設計監理立会い（4回）',
      ],
    },
  },
  {
    id: 'tier-turnkey',
    code: '02',
    title: {
      vi: 'Design & Build Trọn gói',
      en: 'Turnkey Design & Build',
      ja: '設計・施工一貫パッケージ',
    },
    subtitle: {
      vi: 'Một đầu mối chịu trách nhiệm toàn diện từ ý tưởng đến chìa khóa trao tay.',
      en: 'Single-point accountability from architectural concept to key handover.',
      ja: '構想から引渡しまで窓口一つで完全対応。',
    },
    priceRange: {
      vi: '6,8 – 12,5 triệu ₫',
      en: '$268 – $490',
      ja: '¥41,000 – ¥75,000',
    },
    unit: { vi: '/ m² hoàn thiện', en: '/ sqm turnkey', ja: '/ ㎡' },
    duration: { vi: '5 – 9 tháng', en: '5 – 9 months', ja: '5〜9ヶ月' },
    recommended: true,
    includes: {
      vi: [
        'Miễn phí 100% chi phí thiết kế khi ký hợp đồng thi công',
        'Dự toán BOQ minh bạch từng mã vật liệu & khóa ngân sách',
        'Báo cáo tiến độ hình ảnh hàng tuần & camera công trường',
        'Sản xuất đồ nội thất gỗ may đo tại xưởng kiểm duyệt trực tiếp',
        'Bảo hành kết cấu 05 năm, bảo trì kỹ thuật định kỳ 24 tháng',
      ],
      en: [
        'Design fee credited 100% upon turnkey construction agreement',
        'Itemized material BOQ with strict budget variance lock',
        'Weekly illustrated site progress logs & QA sign-offs',
        'Custom joinery fabricated in-house with client sample approval',
        '5-year structural warranty & 24-month scheduled maintenance',
      ],
      ja: [
        '施工ご契約時に設計料を100%充当',
        '全資材を明示したBOQ積算と予算管理',
        '週次の現場写真レポートと品質検査記録',
        '自社提携工房による造作家具製作・サンプル確認',
        '構造5年保証・24ヶ月定期メンテナンス',
      ],
    },
  },
  {
    id: 'tier-interior',
    code: '03',
    title: {
      vi: 'Thiết kế & Thi công Nội thất',
      en: 'Interior Design & Fit-Out',
      ja: '内装設計・施工',
    },
    subtitle: {
      vi: 'Dành cho căn hộ, penthouse, văn phòng, showroom và không gian F&B.',
      en: 'Tailored for penthouses, apartments, offices, showrooms & hospitality.',
      ja: 'ペントハウス・オフィス・店舗・飲食空間向け。',
    },
    priceRange: {
      vi: '320.000 – 450.000 ₫',
      en: '$13 – $18',
      ja: '¥1,950 – ¥2,750',
    },
    unit: { vi: '/ m² thiết kế', en: '/ sqm design', ja: '/ ㎡' },
    duration: { vi: '25 – 40 ngày', en: '25 – 40 days', ja: '25〜40日' },
    includes: {
      vi: [
        'Moodboard vật liệu thật (đá, gỗ, kim loại, vải dệt, ánh sáng)',
        'Phối cảnh 3D chi tiết từng không gian & kiểm tra nhiệt độ màu Kelvin',
        'Bản vẽ triển khai sản xuất đồ gỗ rời & liền tường chuẩn milimet',
        'Phối hợp nhà cung cấp thiết bị bếp, smarthome & điều hòa âm trần',
        'Cập nhật bảng giá vật liệu theo thời gian thực ngay trên nền tảng',
      ],
      en: [
        'Physical material moodboard (stone, timber, bronze, textiles)',
        'Room-by-room 3D views with Kelvin architectural lighting studies',
        'Millimeter-accurate joinery & built-in shop drawings',
        'Coordination of kitchen appliances, smarthome & concealed HVAC',
        'Live supplier pricing synced directly inside the client portal',
      ],
      ja: [
        '実物マテリアルボード（石・木・金属・ファブリック）',
        '空間別3Dパースと色温度ケルビン照明計画',
        'ミリ単位の造作家具製作図面',
        'キッチン設備・スマートホーム・空調機器の統合調整',
        'リアルタイム建材価格データベース連携',
      ],
    },
  },
];

export const PARTNER_BRANDS: PartnerBrand[] = [
  { name: 'Vicostone', category: { vi: 'Đá thạch anh', en: 'Engineered Quartz', ja: '人工水晶石' }, origin: 'Vietnam' },
  { name: 'An Cường', category: { vi: 'Gỗ nội thất', en: 'Architectural Wood', ja: '化粧材・木質' }, origin: 'Vietnam' },
  { name: 'EuroWindow', category: { vi: 'Nhôm kính Low-E', en: 'Low-E Glazing', ja: '高断熱サッシ' }, origin: 'Vietnam / EU' },
  { name: 'Häfele', category: { vi: 'Phụ kiện & Thiết bị', en: 'Hardware & Fittings', ja: '建築金物' }, origin: 'Germany' },
  { name: 'TOTO', category: { vi: 'Thiết bị vệ sinh', en: 'Sanitaryware', ja: '衛生陶器' }, origin: 'Japan' },
  { name: 'Jotun', category: { vi: 'Sơn kiến trúc', en: 'Architectural Coat', ja: '建築塗料' }, origin: 'Norway' },
  { name: 'Secoin', category: { vi: 'Gạch bông nghệ thuật', en: 'Encaustic Tile', ja: 'アートタイル' }, origin: 'Vietnam' },
  { name: 'Schneider Electric', category: { vi: 'Điện & Smarthome', en: 'Smart Automation', ja: 'スマート電気' }, origin: 'France' },
];

export const STUDIO_AWARDS: AwardItem[] = [
  {
    year: '2026',
    title: {
      vi: 'Top Studio Đương đại TP.HCM',
      en: 'Featured Contemporary Studio HCMC',
      ja: 'ホーチミン注目現代建築スタジオ',
    },
    org: 'Vietnam Arch Review',
  },
  {
    year: '2025',
    title: {
      vi: 'Giải thiết kế Nhà ở Nhiệt đới',
      en: 'Tropical Residential Merit Award',
      ja: '熱帯住宅デザイン奨励賞',
    },
    org: 'Indochina Design Circle',
  },
  {
    year: '2024',
    title: {
      vi: 'Chuẩn quy trình BIM Design & Build',
      en: 'BIM-Integrated Delivery Certification',
      ja: 'BIM統合設計施工認証',
    },
    org: 'APAC Build Forum',
  },
  {
    year: '2023',
    title: {
      vi: 'Ấn phẩm Nội thất Tối giản tiêu biểu',
      en: 'Minimalist Interior Monograph Selection',
      ja: 'ミニマル内装モノグラフ選出',
    },
    org: 'Atelier Asia Press',
  },
];

export const TESTIMONIALS: TestimonialItem[] = [
  {
    id: 'tst-1',
    quote: {
      vi: 'Điểm khác biệt lớn nhất của CUBIC là được xem trước mô hình 3D, đổi vật liệu đá – gỗ và đối chiếu từng dòng dự toán trước khi đào móng. Nhà hoàn thiện giống bản vẽ đến từng khe sáng.',
      en: 'Previewing the live 3D massing, swapping stone and timber swatches, and locking every BOQ line before excavation gave us complete peace of mind. The built villa matches every ray of light.',
      ja: '着工前に3Dモデルと石・木材のサンプル、見積明細を全て確認できたことが最大の安心感でした。完成した住宅は光の一筋まで図面通りです。',
    },
    author: 'Anh Hoàng Minh',
    projectLabel: {
      vi: 'Biệt thự Thảo Điền · TP. Thủ Đức',
      en: 'Thao Dien Villa · Thu Duc City',
      ja: 'タオディエン邸・ホーチミン市',
    },
    year: 2026,
    areaSqm: 420,
  },
  {
    id: 'tst-2',
    quote: {
      vi: 'Đội ngũ giải quyết cực khéo bài toán lấy sáng và thông gió cho nhà phố 5m mặt tiền. Từ bản vẽ kỹ thuật đến lúc nghiệm thu đều minh bạch, không phát sinh chi phí bất ngờ.',
      en: 'The architects solved daylight and cross-ventilation brilliantly on a tight 5m urban lot. Every milestone stayed transparent with zero surprise budget overruns.',
      ja: '間口5mの都市型住宅に抜群の採光と通風を実現してくれました。工程も予算も終始透明で追加費用はありませんでした。',
    },
    author: 'Chị Nguyễn Lan Anh',
    projectLabel: {
      vi: 'Nhà phố Bình Thạnh · TP.HCM',
      en: 'Binh Thanh Townhouse · HCMC',
      ja: 'ビンタン区タウンハウス',
    },
    year: 2025,
    areaSqm: 265,
  },
  {
    id: 'tst-3',
    quote: {
      vi: 'Văn phòng studio của chúng tôi được thi công đúng tiến độ 45 ngày. Hệ tiêu âm, ánh sáng 3000K và bố trí bàn làm việc giúp trải nghiệm tiếp khách chuyên nghiệp hơn hẳn.',
      en: 'Our studio office delivered right on the 45-day schedule. The acoustic ceilings, 3000K architectural lighting, and client lounge transformed how we host partners.',
      ja: 'オフィス内装は45日間の予定通り竣工。吸音天井と3000Kの建築照明により、来客体験が劇的に向上しました。',
    },
    author: 'Mr. David Chen',
    projectLabel: {
      vi: 'Văn phòng Quận 1 · TP.HCM',
      en: 'District 1 Studio Office · HCMC',
      ja: '1区スタジオオフィス',
    },
    year: 2025,
    areaSqm: 310,
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-1',
    question: {
      vi: 'CUBIC có nhận thiết kế riêng hay bắt buộc thi công trọn gói?',
      en: 'Can we commission design only, or is turnkey build required?',
      ja: '設計のみの発注は可能ですか？',
    },
    answer: {
      vi: 'Khách hàng hoàn toàn linh hoạt chọn gói Thiết kế Kiến trúc, Thiết kế Nội thất độc lập hoặc Design & Build trọn gói. Nếu chuyển sang thi công trọn gói cùng CUBIC, chi phí thiết kế sẽ được khấu trừ 100% theo điều khoản hợp đồng.',
      en: 'You may commission standalone Architecture or Interior Design packages, or choose Turnkey Design & Build. When upgrading to turnkey execution with CUBIC, the design fee is 100% credited.',
      ja: '設計のみ（建築・内装）のご依頼も、設計施工一貫も柔軟にお選びいただけます。施工をご契約いただく場合は設計料を全額充当いたします。',
    },
  },
  {
    id: 'faq-2',
    question: {
      vi: 'Hồ sơ bàn giao có kèm file CAD/BIM và xem trước 3D không?',
      en: 'Are CAD/BIM files and browser 3D previews included?',
      ja: 'CAD/BIMデータや3Dプレビューは含まれますか？',
    },
    answer: {
      vi: 'Có. Mọi dự án đều được dựng mô hình 3D trực quan để bạn tự xoay, kiểm tra ánh sáng ngày/đêm ngay trên trình duyệt, đồng thời bàn giao đầy đủ bản vẽ kỹ thuật PDF, CAD (DWG/DXF) và bảng thống kê vật liệu BOQ.',
      en: 'Yes. Every project includes an interactive browser 3D preview to inspect day/night lighting, alongside complete PDF sheets, CAD (DWG/DXF) files, and itemized material BOQs.',
      ja: 'はい。ブラウザ上で昼夜照明を確認できる3Dモデルに加え、PDF・CAD（DWG/DXF）図面および積算書（BOQ）を完備して納品します。',
    },
  },
  {
    id: 'faq-3',
    question: {
      vi: 'Làm sao CUBIC kiểm soát không phát sinh chi phí khi thi công?',
      en: 'How does CUBIC prevent unexpected construction cost overruns?',
      ja: '施工中の追加費用はどのように防ぎますか？',
    },
    answer: {
      vi: 'Chúng tôi bóc tách chi tiết từng hạng mục theo đơn giá nhà cung cấp cập nhật thời gian thực, duyệt mẫu vật liệu vật lý trước khi đặt hàng và khóa ngân sách theo từng giai đoạn nghiệm thu.',
      en: 'We prepare line-by-line BOQs synced with real-time supplier pricing, approve physical material samples prior to procurement, and lock budgets at every milestone sign-off.',
      ja: 'リアルタイム建材単価に基づく明細積算、発注前の実物サンプル承認、工程ごとの予算ロックを徹底しています。',
    },
  },
  {
    id: 'faq-4',
    question: {
      vi: 'Chính sách bảo hành và bảo trì sau bàn giao như thế nào?',
      en: 'What warranty and after-handover maintenance apply?',
      ja: '引渡し後の保証とメンテナンス内容を教えてください。',
    },
    answer: {
      vi: 'CUBIC bảo hành kết cấu phần thô 05 năm, chống thấm 03 năm, hệ thống MEP và nội thất gỗ may đo 02 năm, kèm lịch kiểm tra bảo trì định kỳ miễn phí trong 24 tháng đầu.',
      en: 'CUBIC provides a 5-year structural warranty, 3-year waterproofing coverage, 2-year MEP & custom joinery warranty, plus complimentary scheduled inspections for the first 24 months.',
      ja: '構造5年、防水3年、設備・造作家具2年の保証に加え、引渡し後24ヶ月間の定期点検を無料で実施します。',
    },
  },
  {
    id: 'faq-5',
    question: {
      vi: 'CUBIC có nhận thiết kế – thi công ngoài TP.HCM không?',
      en: 'Does CUBIC take commissions outside Ho Chi Minh City?',
      ja: 'ホーチミン市外の案件にも対応していますか？',
    },
    answer: {
      vi: 'Có. Chúng tôi thường xuyên triển khai biệt thự nghỉ dưỡng và nhà ở tại Đà Lạt, Phú Quốc, Nha Trang, Vũng Tàu, Bình Dương, Đồng Nai và hỗ trợ họp duyệt 3D trực tuyến cho chủ đầu tư ở nước ngoài.',
      en: 'Yes. We regularly deliver residences and resorts in Da Lat, Phu Quoc, Nha Trang, Vung Tau, Binh Duong, and Dong Nai, with remote 3D review sessions for overseas clients.',
      ja: 'はい。ダラット、フーコック、ニャチャン、ブンタウなど各地で実績があり、海外在住の施主様ともオンライン3D会議で進行可能です。',
    },
  },
];
