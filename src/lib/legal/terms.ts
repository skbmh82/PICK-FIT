import type { LegalDoc } from "@/components/LegalPage";
import { CONTACT_EMAIL, OPERATOR } from "./privacy";

export const TERMS: Record<"ko" | "en", LegalDoc> = {
  ko: {
    title: "이용약관",
    effective: "시행일: 2026년 12월 10일",
    intro: `이 약관은 ${OPERATOR}(이하 "운영자")가 제공하는 AI 가상 피팅 서비스 PICK FIT(이하 "서비스")의 이용 조건과 절차, 운영자와 회원의 권리·의무를 정합니다.`,
    sections: [
      {
        h: "제1조 (용어의 정의)",
        body: [
          "- 회원: 이 약관에 동의하고 서비스에 로그인한 사람",
          "- 이용권: 가상 피팅을 이용할 수 있는 횟수 (오늘의 무료 이용권, 가입 환영 이용권, Pi 결제 이용권 등)",
          "- FIT: 출석, 친구 초대 등 활동으로 적립되어 추가 피팅에 사용할 수 있는 서비스 내 포인트",
        ],
      },
      {
        h: "제2조 (약관의 효력과 변경)",
        body: ["이 약관은 서비스 화면에 게시함으로써 효력이 생깁니다. 운영자는 관련 법령을 위반하지 않는 범위에서 약관을 변경할 수 있으며, 변경 시 시행 7일 전부터 서비스 내에 공지합니다."],
      },
      {
        h: "제3조 (이용 자격과 계정)",
        body: [
          "- 서비스는 만 14세 이상만 이용할 수 있습니다.",
          "- 회원은 본인의 계정(Pi Network 계정 등)으로만 서비스를 이용해야 하며, 계정을 타인에게 양도·대여할 수 없습니다.",
        ],
      },
      {
        h: "제4조 (서비스 내용)",
        body: [
          "- 서비스는 회원이 올린 본인 사진과 옷 이미지를 AI로 합성해 착용 모습을 미리 보여 줍니다.",
          "- AI 결과는 참고용 이미지이며, 실제 착용감·사이즈·색상과 다를 수 있습니다.",
          "- 서비스 안정과 비용 관리를 위해 1인 및 서비스 전체의 하루 이용 횟수를 제한할 수 있습니다. 전체 한도에 도달하면 다음 날 0시(한국 시간)까지 피팅이 제한됩니다.",
        ],
      },
      {
        h: "제5조 (이용권과 FIT)",
        body: [
          "- FIT은 현금 가치가 없는 서비스 내 포인트로, 현금·암호화폐로 환전하거나 타인에게 양도할 수 없습니다.",
          "- 이용권과 FIT의 지급 기준(횟수, 적립량, 사용 가격, 유효 기간)은 운영 정책에 따라 변경될 수 있으며, 변경 시 서비스 내에 안내합니다.",
          "- 피팅이 시스템 오류로 실패하면 사용된 이용권 또는 FIT은 자동으로 반환됩니다.",
          "- 부정한 방법(다중 계정, 자동화 도구, 오류 악용 등)으로 얻은 이용권·FIT은 회수되며, 이용이 제한될 수 있습니다.",
        ],
      },
      {
        h: "제6조 (Pi 결제)",
        body: [
          "- 유료 이용권과 멤버십은 Pi Network 결제를 통해 구매할 수 있으며, 결제는 Pi Network의 정책을 따릅니다.",
          "- 결제는 실제 Pi로 이루어지며, Pi로만 결제할 수 있습니다.",
          "- 오늘의 이용권은 구매한 날(한국 시간) 자정까지 사용할 수 있고, 1인 하루 1번 구매할 수 있습니다.",
          "- 베타 기간의 이용권 가격·구성과 멤버십은 조정될 수 있으며, 변경 시 미리 안내합니다.",
          "- 디지털 이용권의 특성상 이미 사용한 이용권은 청약철회(환불)가 제한됩니다. 사용하지 않은 이용권의 환불은 문의처로 요청할 수 있습니다.",
        ],
      },
      {
        h: "제7조 (회원의 의무)",
        body: [
          "회원은 다음 행위를 해서는 안 됩니다.",
          "- 타인의 사진을 본인 동의 없이 올리는 행위",
          "- 음란물, 불법 촬영물, 폭력적이거나 혐오를 조장하는 이미지를 올리는 행위",
          "- 미성년자의 사진을 부적절한 목적으로 이용하는 행위",
          "- 결과 이미지를 타인 사칭, 허위 정보 유포 등 불법적인 목적으로 사용하는 행위",
          "- 자동화 도구 등으로 서비스에 과도한 부하를 주거나, 서비스를 역설계·복제하는 행위",
        ],
      },
      {
        h: "제8조 (콘텐츠의 권리)",
        body: [
          "- 회원이 올린 사진의 권리는 회원에게 있습니다. 회원은 서비스 제공(피팅 처리, 저장, 표시)에 필요한 범위에서만 운영자가 이를 이용하는 것에 동의합니다.",
          "- 회원은 피팅 결과 이미지를 개인적·비상업적 용도로 자유롭게 저장하고 공유할 수 있습니다. 옷 이미지의 저작권은 해당 판매자·제작자에게 있을 수 있습니다.",
        ],
      },
      {
        h: "제9조 (서비스의 변경과 중단)",
        body: ["운영자는 시스템 점검, AI 제공업체의 사정, 기타 불가피한 사유가 있을 때 서비스의 전부 또는 일부를 변경하거나 일시 중단할 수 있으며, 가능한 경우 미리 안내합니다."],
      },
      {
        h: "제10조 (책임의 제한)",
        body: [
          "- 운영자는 AI 결과의 정확성을 보장하지 않으며, 결과를 바탕으로 한 구매 결정에 대해 책임지지 않습니다.",
          "- 운영자는 회원의 귀책 사유, 천재지변, Pi Network 등 외부 서비스의 장애로 인한 손해에 대해 책임지지 않습니다.",
        ],
      },
      {
        h: "제11조 (탈퇴와 이용 제한)",
        body: [
          "- 회원은 언제든지 탈퇴할 수 있으며, 탈퇴 시 사진·옷장·피팅 기록·FIT 등 모든 데이터가 삭제되고 복구할 수 없습니다.",
          "- 운영자는 회원이 이 약관을 위반하면 사전 안내 후 이용을 제한하거나 계정을 해지할 수 있습니다.",
        ],
      },
      {
        h: "제12조 (준거법과 분쟁 해결)",
        body: ["이 약관은 대한민국 법률에 따르며, 분쟁이 발생하면 민사소송법에 따른 관할 법원에서 해결합니다."],
      },
      {
        h: "문의",
        body: [`- 운영자: ${OPERATOR}`, `- 이메일: ${CONTACT_EMAIL}`],
      },
    ],
  },
  en: {
    title: "Terms of Service",
    effective: "Effective date: December 10, 2026",
    intro: `These Terms govern your use of PICK FIT (the "Service"), an AI virtual try-on service operated by ${OPERATOR} (the "Operator"), and set out the rights and obligations of the Operator and users.`,
    sections: [
      {
        h: "1. Definitions",
        body: [
          "- User: anyone who agrees to these Terms and signs in to the Service",
          "- Pass: an allowance of virtual try-ons (e.g. Daily Free Pass, Welcome Pass, Pi Pass)",
          "- FIT: in-app points earned through activities such as attendance and referrals, which can be spent on extra try-ons",
        ],
      },
      {
        h: "2. Effect and Changes",
        body: ["These Terms take effect when posted in the Service. The Operator may change them to the extent permitted by law and will announce changes in the Service at least 7 days before they take effect."],
      },
      {
        h: "3. Eligibility and Accounts",
        body: [
          "- You must be at least 14 years old to use the Service.",
          "- You may only use your own account (such as your Pi Network account) and may not transfer or lend it to others.",
        ],
      },
      {
        h: "4. The Service",
        body: [
          "- The Service uses AI to combine a photo of you with a clothing image to preview how the item might look on you.",
          "- AI results are for reference only and may differ from the actual fit, size and color.",
          "- To keep the Service stable and costs manageable, daily usage may be limited per user and for the Service as a whole. When the overall limit is reached, try-ons are unavailable until midnight (Korea Standard Time).",
        ],
      },
      {
        h: "5. Passes and FIT",
        body: [
          "- FIT has no cash value and cannot be exchanged for cash or cryptocurrency or transferred to other users.",
          "- The rules for passes and FIT (allowances, earning amounts, prices and validity periods) may change under our operating policy; changes will be announced in the Service.",
          "- If a try-on fails because of a system error, the pass or FIT used is returned automatically.",
          "- Passes or FIT obtained by improper means (multiple accounts, automation, exploiting bugs, etc.) will be revoked and your use may be restricted.",
        ],
      },
      {
        h: "6. Pi Payments",
        body: [
          "- Paid passes and memberships can be purchased with Pi Network payments, which are subject to Pi Network's policies.",
          "- Payments are made in real Pi, and Pi is the only accepted payment method.",
          "- A daily pass can be used until midnight (KST) on the day of purchase, and each person can buy one per day.",
          "- During the beta, pass prices, pass contents and memberships may change. We will notify you in advance.",
          "- Because passes are digital goods, passes that have already been used cannot be refunded. You may request a refund of unused passes by contacting us.",
        ],
      },
      {
        h: "7. User Obligations",
        body: [
          "You must not:",
          "- upload photos of other people without their consent;",
          "- upload obscene, illegally captured, violent or hateful images;",
          "- use photos of minors for inappropriate purposes;",
          "- use result images for unlawful purposes such as impersonation or spreading false information;",
          "- overload the Service with automated tools, or reverse-engineer or copy the Service.",
        ],
      },
      {
        h: "8. Content Rights",
        body: [
          "- You retain the rights to the photos you upload. You allow the Operator to use them only as needed to provide the Service (processing, storing and displaying try-ons).",
          "- You may freely save and share your result images for personal, non-commercial use. Copyright in clothing images may belong to their sellers or creators.",
        ],
      },
      {
        h: "9. Changes and Interruptions",
        body: ["The Operator may change or temporarily suspend all or part of the Service for maintenance, issues with AI providers, or other unavoidable reasons, and will give advance notice where possible."],
      },
      {
        h: "10. Limitation of Liability",
        body: [
          "- The Operator does not guarantee the accuracy of AI results and is not responsible for purchase decisions based on them.",
          "- The Operator is not liable for damages caused by the user's own fault, force majeure, or outages of external services such as Pi Network.",
        ],
      },
      {
        h: "11. Account Deletion and Restrictions",
        body: [
          "- You may delete your account at any time. All of your data — photos, wardrobe, try-on history and FIT — will be deleted and cannot be recovered.",
          "- If you violate these Terms, the Operator may restrict your use or terminate your account after notice.",
        ],
      },
      {
        h: "12. Governing Law",
        body: ["These Terms are governed by the laws of the Republic of Korea. Disputes will be resolved by the competent court under the Korean Civil Procedure Act."],
      },
      {
        h: "Contact",
        body: [`- Operator: ${OPERATOR}`, `- Email: ${CONTACT_EMAIL}`],
      },
    ],
  },
};
