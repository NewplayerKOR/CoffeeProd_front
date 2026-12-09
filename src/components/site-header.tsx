import Link from "next/link"

import { CartNavButton } from "@/app/cart/cart-nav-button"
import { HomeAuthActions } from "@/app/home-auth-actions"
import { ThemeToggle } from "@/components/theme-toggle"
import { NavigationLink } from "@/components/navigation-link"
import { SiteMobileMenu } from "@/components/site-mobile-menu"

const navigation = [
  { href: "/about", label: "소개" },
  { href: "/products", label: "상품" },
  { href: "/recommendations", label: "취향 추천" },
  { href: "/coffee-profiles", label: "커피 프로필" },
  { href: "/orders", label: "주문" },
]

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link
          href="/"
          className="site-wordmark inline-flex items-center gap-1.5 whitespace-nowrap"
          aria-label="CoffeeProd 메인"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            width="24"
            height="24"
            fill="currentColor"
            className="shrink-0 text-[#104D3D] dark:text-[#FFF5E4]"
          >
            <path d="M 22 76 C 9 67 15 48 27 33 C 39 17 59 10 75 16 C 76 31 61 39 46 49 C 34 57 28 66 27 79 C 25 78 23 77 22 76 Z" />
            <path d="M 35 83 C 34 69 46 61 60 51 C 73 42 83 33 84 22 C 94 32 90 51 80 66 C 67 84 49 93 35 83 Z" />
          </svg>
          CoffeeProd
        </Link>

        <nav className="site-desktop-nav" aria-label="주요 메뉴">
          {navigation.map((item) => (
            <NavigationLink key={item.href} href={item.href}>
              {item.label}
            </NavigationLink>
          ))}
        </nav>

        <div className="site-desktop-actions">
          <CartNavButton iconOnly />
          <ThemeToggle />
          <HomeAuthActions compact />
        </div>

        <div className="site-mobile-actions">
          <CartNavButton iconOnly />
          <ThemeToggle />
          <SiteMobileMenu>
            <nav aria-label="모바일 주요 메뉴">
              {navigation.map((item) => (
                <NavigationLink key={item.href} href={item.href}>
                  {item.label}
                </NavigationLink>
              ))}
            </nav>
            <div className="site-mobile-account">
              <HomeAuthActions />
            </div>
          </SiteMobileMenu>
        </div>
      </div>
    </header>
  )
}
