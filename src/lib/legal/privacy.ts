import type { LegalDoc } from "@/components/LegalPage";

export const CONTACT_EMAIL = "skbmh82@naver.com";
export const OPERATOR = "Boutique";

export const PRIVACY: Record<"ko" | "en", LegalDoc> = {
  ko: {
    title: "개인정보처리방침",
    effective: "시행일: 2026년 12월 10일",
    intro: `PICK FIT(이하 "서비스")을 운영하는 ${OPERATOR}(이하 "운영자")는 「개인정보 보호법」 등 관련 법령을 준수하며, 이용자의 개인정보를 소중히 다룹니다. 이 방침은 서비스가 어떤 정보를 왜 수집하고, 어떻게 보관·삭제하는지 설명합니다.`,
    sections: [
      {
        h: "1. 수집하는 개인정보",
        body: [
          "- 계정 정보: Pi Network 사용자 식별자(UID) 및 사용자명 (이메일 주소는 수집하지 않습니다)",
          "- 업로드 이미지: 가상 피팅을 위해 직접 올린 본인 전신 사진, 옷(상품) 이미지",
          "- 생성 이미지: AI 가상 피팅 결과 이미지",
          "- 이용 기록: 피팅 내역, 출석 기록, FIT 적립·사용 내역, 친구 초대 기록, Pi 결제 내역(결제 ID·거래 ID·금액)",
          "- 자동 수집 정보: 로그인 유지를 위한 쿠키, 초대 코드 쿠키, 접속 로그",
        ],
      },
      {
        h: "2. 수집 목적",
        body: [
          "- AI 가상 피팅 서비스 제공 및 결과 저장·조회",
          "- 회원 식별, 로그인 유지, 부정 이용 방지 (하루 이용 한도 관리 등)",
          "- 출석 보상·FIT·친구 초대 등 리워드 제공",
          "- Pi 결제 확인 및 이용권 지급, 문의 응대",
        ],
      },
      {
        h: "3. 보관 기간 및 삭제",
        body: [
          "- 본인 전신 사진: 업로드 후 30일이 지나면 자동 삭제됩니다. 피팅 화면의 [저장된 내 전신 사진 지금 삭제]로 언제든 바로 삭제할 수도 있습니다.",
          "- 피팅 결과 이미지: 생성 후 30일이 지나면 자동 삭제됩니다. (유료 멤버십 회원은 멤버십 기간 동안 보관)",
          "- 옷 이미지, 계정 정보, 이용 기록: 회원 탈퇴 시까지 보관하며, 탈퇴 즉시 삭제합니다.",
          "- 단, 관련 법령에 따라 보관이 필요한 거래 기록은 해당 기간 동안 보관 후 삭제합니다.",
        ],
      },
      {
        h: "4. 처리 위탁 및 국외 이전",
        body: [
          "서비스 제공을 위해 아래 업체에 개인정보 처리를 위탁하며, 일부는 해외에서 처리됩니다.",
          "- Replicate, Inc. (미국): AI 가상 피팅 처리 — 전신 사진, 옷 이미지를 피팅 요청 시 네트워크로 전송하며, Replicate의 정책에 따라 처리 후 삭제됩니다.",
          "- Supabase, Inc.: 데이터베이스 및 이미지 저장 — 서버 위치 대한민국(서울)",
          "- Vercel, Inc. (미국 등): 웹 서비스 호스팅",
          "- Pi Network (Pi Core Team): Pi 로그인 및 결제 처리",
          "국외 이전을 원하지 않으시면 서비스 이용을 중단하거나 회원 탈퇴를 요청할 수 있습니다. 이 경우 가상 피팅 기능은 이용할 수 없습니다.",
        ],
      },
      {
        h: "5. 제3자 제공",
        body: ["운영자는 이용자의 개인정보를 제3자에게 판매하거나 제공하지 않습니다. 다만 법령에 따라 요구되는 경우는 예외로 합니다."],
      },
      {
        h: "6. 이용자의 권리",
        body: [
          "이용자는 언제든지 자신의 개인정보 열람·정정·삭제·처리정지를 요청할 수 있으며, 회원 탈퇴를 통해 모든 정보의 삭제를 요청할 수 있습니다. 요청은 아래 문의처로 보내 주시면 지체 없이 처리합니다.",
        ],
      },
      {
        h: "7. 만 14세 미만 아동",
        body: ["서비스는 만 14세 이상만 이용할 수 있으며, 만 14세 미만 아동의 개인정보는 수집하지 않습니다."],
      },
      {
        h: "8. 쿠키",
        body: ["로그인 상태 유지와 친구 초대 코드 저장을 위해 쿠키를 사용합니다. 브라우저 설정에서 쿠키를 거부할 수 있으나, 이 경우 로그인이 필요한 기능을 이용할 수 없습니다."],
      },
      {
        h: "9. 안전성 확보 조치",
        body: [
          "- 모든 통신은 HTTPS로 암호화하여 전송합니다.",
          "- 데이터베이스 접근 권한을 본인 데이터로 제한(행 단위 보안)하고, 관리 기능은 서버에서만 실행합니다.",
          "- 리워드·결제 관련 처리는 서버에서 검증한 뒤에만 반영합니다.",
        ],
      },
      {
        h: "10. 개인정보 보호책임자 및 문의",
        body: [`- 책임자: ${OPERATOR}`, `- 이메일: ${CONTACT_EMAIL}`],
      },
      {
        h: "11. 방침의 변경",
        body: ["이 방침이 변경되는 경우 시행 7일 전부터 서비스 내 공지를 통해 알려드립니다."],
      },
    ],
  },
  en: {
    title: "Privacy Policy",
    effective: "Effective date: December 10, 2026",
    intro: `PICK FIT (the "Service") is operated by ${OPERATOR} (the "Operator"). We respect your privacy and comply with applicable data protection laws, including the Personal Information Protection Act of Korea. This policy explains what we collect, why, and how we store and delete it.`,
    sections: [
      {
        h: "1. Information We Collect",
        body: [
          "- Account information: Pi Network user identifier (UID) and username (we do not collect email addresses)",
          "- Uploaded images: full-body photos of yourself and clothing (product) images you upload for virtual try-on",
          "- Generated images: AI virtual try-on results",
          "- Usage records: try-on history, attendance, FIT earning/spending history, referral records, Pi payment records (payment ID, transaction ID, amount)",
          "- Automatically collected: session cookies, referral-code cookie, access logs",
        ],
      },
      {
        h: "2. Why We Collect It",
        body: [
          "- To provide AI virtual try-on and let you view your results",
          "- To identify users, keep you signed in, and prevent abuse (e.g. daily usage limits)",
          "- To provide rewards such as attendance bonuses, FIT and referrals",
          "- To verify Pi payments, grant passes, and respond to inquiries",
        ],
      },
      {
        h: "3. Retention and Deletion",
        body: [
          "- Full-body photos: automatically deleted 30 days after upload. You can also delete them instantly at any time with [Delete my saved photo now] on the try-on screen.",
          "- Try-on result images: automatically deleted 30 days after creation (kept for the membership period for paid members).",
          "- Clothing images, account information and usage records: kept until you delete your account, then deleted immediately.",
          "- Transaction records that must be retained by law are kept for the legally required period and then deleted.",
        ],
      },
      {
        h: "4. Processors and International Transfers",
        body: [
          "We use the following service providers, some of which process data outside Korea:",
          "- Replicate, Inc. (USA): AI virtual try-on processing — your photo and clothing image are sent over the network when you request a try-on and are deleted according to Replicate's policy.",
          "- Supabase, Inc.: database and image storage — servers located in Seoul, Republic of Korea",
          "- Vercel, Inc. (USA and others): web hosting",
          "- Pi Network (Pi Core Team): Pi sign-in and payment processing",
          "If you do not agree to international transfers, you may stop using the Service or request account deletion; virtual try-on will not be available in that case.",
        ],
      },
      {
        h: "5. Sharing with Third Parties",
        body: ["We do not sell or share your personal information with third parties, except where required by law."],
      },
      {
        h: "6. Your Rights",
        body: [
          "You may request access to, correction, deletion, or suspension of processing of your personal information at any time, and you may delete your account to have all of your data removed. Please contact us using the details below and we will respond without delay.",
        ],
      },
      {
        h: "7. Children",
        body: ["The Service is only available to users aged 14 or older. We do not knowingly collect information from children under 14."],
      },
      {
        h: "8. Cookies",
        body: ["We use cookies to keep you signed in and to store referral codes. You can block cookies in your browser, but features that require sign-in will not work."],
      },
      {
        h: "9. Security",
        body: [
          "- All traffic is encrypted with HTTPS.",
          "- Database access is restricted so that users can only access their own data (row-level security), and administrative operations run only on the server.",
          "- Rewards and payments are applied only after server-side verification.",
        ],
      },
      {
        h: "10. Contact",
        body: [`- Privacy officer: ${OPERATOR}`, `- Email: ${CONTACT_EMAIL}`],
      },
      {
        h: "11. Changes to This Policy",
        body: ["We will notify you in the Service at least 7 days before any change to this policy takes effect."],
      },
    ],
  },
};
