import Link from "next/link";
import type { ComponentProps } from "react";

// 앱 화면용 링크: 화면에 보이기만 해도 서버에서 미리 만드는 동작(prefetch)을 끔.
// 로그인 화면은 모두 요청마다 서버에서 만들어져, 누르지 않은 링크까지 서버 사용량으로 잡힘
export default function AppLink(props: ComponentProps<typeof Link>) {
  return <Link prefetch={false} {...props} />;
}
