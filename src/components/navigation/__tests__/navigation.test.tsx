import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import * as React from "react";

// ---- Mocks ----

let mockLocale: "en" | "bn" = "en";
let mockPathname = "/en/discover";
const mockBack = vi.fn();
const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: vi.fn(),
    back: mockBack,
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => mockPathname,
}));

const mockTranslations: Record<
  "en" | "bn",
  Record<string, Record<string, string>>
> = {
  en: {
    common: {
      brand_name: "PlayFinder AI",
      "nav.discover": "Discover",
      "nav.players": "Players",
      "nav.matches": "Matches",
      "nav.about": "About",
      "nav.login": "Log In",
      "nav.signup": "Sign Up",
      "nav.logout": "Log Out",
      "nav.dashboard": "My Dashboard",
      "nav.owner_dashboard": "Owner Dashboard",
      "nav.admin_dashboard": "Admin Dashboard",
      "nav.home": "Home",
      "nav.my_profile": "My Profile",
      "nav.settings": "Settings",
      "nav.mock_role_switcher_label": "Switch Role (Demo)",
      "aria.open_menu": "Open navigation menu",
      "aria.close_menu": "Close navigation menu",
      "aria.close_drawer": "Close navigation drawer",
      "aria.main_navigation": "Main navigation",
      "aria.mobile_drawer": "Navigation drawer",
      "aria.dashboard_sidebar": "Dashboard navigation",
      "aria.language_switcher": "Switch language",
      "aria.notification_bell": "Notifications",
      "aria.breadcrumb": "Breadcrumb",
      "aria.footer_navigation": "Footer navigation",
      "breadcrumb.home": "Home",
      "roles.guest": "Guest",
      "roles.player": "Player",
      "roles.owner": "Turf Owner",
      "roles.super_admin": "Super Admin",
      "footer.tagline":
        "Discover sports facilities, book turf slots, and find players in Bangladesh.",
      "footer.navigation_heading": "Explore",
      "footer.copyright": "PlayFinder AI — Phase 1.3 UI Foundation",
      "footer.demo_notice": "UI-only mock session & synthetic data demonstration.",
      "language.en": "EN",
      "language.bn": "বাংলা",
      "language.switch_to_en": "Switch language to English",
      "language.switch_to_bn": "Switch language to Bangla",
      shell_placeholder_subtitle: "Bilingual foundation",
    },
    dashboard: {
      "sidebar.overview": "Overview",
      "sidebar.matches": "My Matches",
      "sidebar.bookings": "My Bookings",
      "sidebar.favourites": "Favourite Facilities",
      "sidebar.notifications": "Notifications",
      "sidebar.my_profile": "My Profile",
      "sidebar.settings": "Settings",
    },
    owner: {
      "sidebar.facility_switcher": "Select Facility",
      "sidebar.overview": "Overview",
      "sidebar.bookings": "Bookings",
      "sidebar.availability": "Availability",
      "sidebar.promotions": "Promotions",
      "sidebar.analytics": "Analytics",
      "sidebar.settings": "Settings",
    },
    admin: {
      "sidebar.overview": "Overview",
      "sidebar.verification": "Facility Verification Queue",
      "sidebar.reports": "Misconduct Reports",
      "sidebar.users": "User Management",
      "sidebar.appeals": "Appeals",
      "sidebar.audit_log": "Moderation Log",
      "sidebar.analytics": "Platform Analytics",
    },
  },
  bn: {
    common: {
      brand_name: "PlayFinder AI",
      "nav.discover": "খুঁজুন",
      "nav.players": "খেলোয়াড়",
      "nav.matches": "ম্যাচ",
      "nav.about": "আমাদের সম্পর্কে",
      "nav.login": "লগ ইন",
      "nav.signup": "সাইন আপ",
      "nav.logout": "লগ আউট",
      "nav.dashboard": "আমার ড্যাশবোর্ড",
      "nav.owner_dashboard": "মালিক ড্যাশবোর্ড",
      "nav.admin_dashboard": "অ্যাডমিন ড্যাশবোর্ড",
      "nav.home": "হোম",
      "nav.my_profile": "আমার প্রোফাইল",
      "nav.settings": "সেটিংস",
      "nav.mock_role_switcher_label": "ভূমিকা পরিবর্তন (ডেমো)",
      "aria.open_menu": "নেভিগেশন মেনু খুলুন",
      "aria.close_menu": "নেভিগেশন মেনু বন্ধ করুন",
      "aria.close_drawer": "নেভিগেশন ড্রয়ার বন্ধ করুন",
      "aria.main_navigation": "প্রধান নেভিগেশন",
      "aria.mobile_drawer": "নেভিগেশন ড্রয়ার",
      "aria.dashboard_sidebar": "ড্যাশবোর্ড নেভিগেশন",
      "aria.language_switcher": "ভাষা পরিবর্তন করুন",
      "aria.notification_bell": "নোটিফিকেশন",
      "aria.breadcrumb": "ব্রেডক্রাম্ব",
      "aria.footer_navigation": "ফুটার নেভিগেশন",
      "breadcrumb.home": "হোম",
      "roles.guest": "অতিথি",
      "roles.player": "খেলোয়াড়",
      "roles.owner": "টার্ফ মালিক",
      "roles.super_admin": "সুপার অ্যাডমিন",
      "footer.tagline":
        "বাংলাদেশে খেলার মাঠ খুঁজুন, টার্ফ স্লট বুক করুন এবং খেলার সাথী পান।",
      "footer.navigation_heading": "অন্বেষণ করুন",
      "footer.copyright": "PlayFinder AI — ধাপ ১.৩ ইউআই ভিত্তি",
      "footer.demo_notice": "শুধুমাত্র ইউআই প্রদর্শনের জন্য মক সেশন ও সিন্থেটিক ডেটা।",
      "language.en": "EN",
      "language.bn": "বাংলা",
      "language.switch_to_en": "ভাষা ইংরেজিতে পরিবর্তন করুন",
      "language.switch_to_bn": "ভাষা বাংলায় পরিবর্তন করুন",
      shell_placeholder_subtitle: "দ্বিভাষিক ভিত্তি",
    },
    dashboard: {
      "sidebar.overview": "সংক্ষিপ্ত বিবরণ",
      "sidebar.matches": "আমার ম্যাচ",
      "sidebar.bookings": "আমার বুকিং",
      "sidebar.favourites": "পছন্দের মাঠ",
      "sidebar.notifications": "নোটিফিকেশন",
      "sidebar.my_profile": "আমার প্রোফাইল",
      "sidebar.settings": "সেটিংস",
    },
    owner: {
      "sidebar.facility_switcher": "মাঠ নির্বাচন করুন",
      "sidebar.overview": "সংক্ষিপ্ত বিবরণ",
      "sidebar.bookings": "বুকিংসমূহ",
      "sidebar.availability": "সময়সূচি",
      "sidebar.promotions": "প্রচারণা",
      "sidebar.analytics": "বিশ্লেষণ",
      "sidebar.settings": "সেটিংস",
    },
    admin: {
      "sidebar.overview": "সংক্ষিপ্ত বিবরণ",
      "sidebar.verification": "মাঠ যাচাইকরণ তালিকা",
      "sidebar.reports": "অসদাচরণ অভিযোগ",
      "sidebar.users": "ব্যবহারকারী ব্যবস্থাপনা",
      "sidebar.appeals": "আপিলসমূহ",
      "sidebar.audit_log": "মডারেশন লগ",
      "sidebar.analytics": "প্ল্যাটফর্ম বিশ্লেষণ",
    },
  },
};

vi.mock("next-intl", () => ({
  useLocale: () => mockLocale,
  useTranslations: (ns: string) => {
    const dict = mockTranslations[mockLocale][ns] ?? {};
    return (key: string) => dict[key] ?? `${ns}.${key}`;
  },
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    onClick,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
    onClick?: () => void;
    [key: string]: unknown;
  }) => React.createElement("a", { href, onClick, ...props }, children),
}));

// ---- Imports (after mocks) ----
import { MockAuthProvider, useMockAuth } from "@/lib/auth/mock-auth-context";
import { GlobalHeader } from "@/components/navigation/GlobalHeader";
import { MobileDrawer } from "@/components/navigation/MobileDrawer";
import {
  DashboardSidebar,
  DashboardTabStrip,
} from "@/components/navigation/DashboardSidebar";
import { DashboardLayout } from "@/components/navigation/DashboardLayout";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { Footer } from "@/components/navigation/Footer";
import { PageBackButton } from "@/components/navigation/PageBackButton";

// ---- Test Helpers ----

function renderWithAuth(
  ui: React.ReactElement,
  {
    role = "guest",
    locale = "en",
    pathname = "/en/discover",
  }: { role?: string; locale?: "en" | "bn"; pathname?: string } = {},
) {
  mockLocale = locale;
  mockPathname = pathname;

  function RoleSetter({
    children,
    targetRole,
  }: {
    children: React.ReactNode;
    targetRole: string;
  }) {
    const { setRole } = useMockAuth();
    React.useEffect(() => {
      setRole(targetRole as Parameters<typeof setRole>[0]);
    }, [targetRole, setRole]);
    return <>{children}</>;
  }

  return render(
    <MockAuthProvider>
      <RoleSetter targetRole={role}>{ui}</RoleSetter>
    </MockAuthProvider>,
  );
}

// =====================================================
// GLOBAL HEADER TESTS
// =====================================================

describe("GlobalHeader", () => {
  it("renders brand name", () => {
    renderWithAuth(<GlobalHeader />);
    expect(screen.getByText("PlayFinder AI")).toBeTruthy();
  });

  it("renders Discover, Players, Matches links for guest", () => {
    renderWithAuth(<GlobalHeader />);
    const links = screen.getAllByRole("link");
    const hrefs = links.map((el) => el.getAttribute("href"));
    expect(hrefs).toContain("/en/discover");
    expect(hrefs).toContain("/en/players");
    expect(hrefs).toContain("/en/matches");
  });

  it("renders login/signup buttons for guest", () => {
    renderWithAuth(<GlobalHeader />);
    const links = screen.getAllByRole("link");
    const hrefs = links.map((el) => el.getAttribute("href"));
    expect(hrefs).toContain("/en/login");
    expect(hrefs).toContain("/en/register");
  });

  it("renders dashboard link and notification bell for authenticated player", () => {
    renderWithAuth(<GlobalHeader />, { role: "player" });
    const links = screen.getAllByRole("link");
    const hrefs = links.map((el) => el.getAttribute("href"));
    expect(hrefs).toContain("/en/dashboard");
    expect(
      screen.getByRole("link", { name: "Notifications" }).getAttribute("href"),
    ).toBe("/en/dashboard/notifications");
  });

  it("renders owner dashboard link for owner", () => {
    renderWithAuth(<GlobalHeader />, { role: "owner" });
    const links = screen.getAllByRole("link");
    const hrefs = links.map((el) => el.getAttribute("href"));
    expect(hrefs).toContain("/en/owner/dashboard");
  });

  it("renders the admin dashboard link for Super Admin", () => {
    renderWithAuth(<GlobalHeader />, { role: "super_admin" });
    expect(
      screen
        .getAllByRole("link")
        .map((el) => el.getAttribute("href")),
    ).toContain("/en/admin/dashboard");

  });

  it("resets session to guest when Log Out is clicked", () => {
    renderWithAuth(<GlobalHeader />, { role: "player" });
    const logoutBtn = screen.getByRole("button", { name: "Log Out" });
    fireEvent.click(logoutBtn);
    expect(
      screen
        .getAllByRole("link")
        .map((el) => el.getAttribute("href")),
    ).toContain("/en/login");
  });

  it("hides public nav links for admin roles", () => {
    renderWithAuth(<GlobalHeader />, { role: "super_admin" });
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(nav.querySelectorAll("a").length).toBe(0);
  });

  it("renders mobile hamburger button with correct aria-label", () => {
    renderWithAuth(<GlobalHeader />);
    const button = screen.getByRole("button", {
      name: "Open navigation menu",
    });
    expect(button).toBeTruthy();
  });

  it("marks active route with aria-current=page and active style", () => {
    renderWithAuth(<GlobalHeader />, { pathname: "/en/discover" });
    const discoverLinks = screen
      .getAllByRole("link")
      .filter((el) => el.getAttribute("aria-current") === "page");
    expect(discoverLinks.length).toBeGreaterThan(0);
    expect(discoverLinks[0]?.getAttribute("href")).toBe("/en/discover");
  });

  it("renders Bangla labels when locale is bn", () => {
    renderWithAuth(<GlobalHeader />, { locale: "bn", pathname: "/bn/matches" });
    expect(screen.getByRole("link", { name: "খুঁজুন" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "খেলোয়াড়" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "ম্যাচ" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "লগ ইন" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "সাইন আপ" })).toBeTruthy();
  });
});

// =====================================================
// MOBILE DRAWER TESTS
// =====================================================

describe("MobileDrawer", () => {
  it("renders nothing when closed", () => {
    renderWithAuth(<MobileDrawer open={false} onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("renders left slide-in dialog with 80vw and max-w-[320px]", () => {
    renderWithAuth(<MobileDrawer open={true} onClose={vi.fn()} />);
    const dialog = screen.getByRole("dialog");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-label")).toBe("Navigation drawer");
    expect(dialog.className).toContain("w-[80vw]");
    expect(dialog.className).toContain("max-w-[320px]");
  });

  it("renders navigation links and login/signup for guest", () => {
    renderWithAuth(<MobileDrawer open={true} onClose={vi.fn()} />);
    const hrefs = screen
      .getAllByRole("link")
      .map((el) => el.getAttribute("href"));
    expect(hrefs).toContain("/en/discover");
    expect(hrefs).toContain("/en/players");
    expect(hrefs).toContain("/en/matches");
    expect(hrefs).toContain("/en/login");
    expect(hrefs).toContain("/en/register");
  });

  it("renders dashboard and profile links for authenticated player", () => {
    renderWithAuth(<MobileDrawer open={true} onClose={vi.fn()} />, {
      role: "player",
    });
    const hrefs = screen
      .getAllByRole("link")
      .map((el) => el.getAttribute("href"));
    expect(hrefs).toContain("/en/dashboard");
    expect(hrefs).toContain("/en/players/mock_player_one");
  });

  it("closes on Escape key and backdrop click", () => {
    const onClose = vi.fn();
    renderWithAuth(<MobileDrawer open={true} onClose={onClose} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId("drawer-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("traps Tab and Shift+Tab focus within the drawer", () => {
    renderWithAuth(<MobileDrawer open={true} onClose={vi.fn()} />);
    const dialog = screen.getByRole("dialog");
    const closeBtn = screen.getByRole("button", {
      name: "Close navigation drawer",
    });
    const signupLink = screen.getByRole("link", { name: "Sign Up" });

    // Initial focus enters the drawer
    expect(dialog.contains(document.activeElement)).toBe(true);

    // Shift+Tab from first element wraps to last
    closeBtn.focus();
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(signupLink);

    // Tab from last element wraps to first
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(closeBtn);
  });

  it("restores previous body overflow and preserves focus when onClose identity changes on rerender", () => {
    document.body.style.overflow = "clip";
    const trigger = document.createElement("button");
    trigger.textContent = "Open Drawer Trigger";
    document.body.appendChild(trigger);
    trigger.focus();

    const firstClose = vi.fn();
    const secondClose = vi.fn();

    const { rerender } = render(
      <MockAuthProvider>
        <MobileDrawer open={true} onClose={firstClose} />
      </MockAuthProvider>,
    );

    expect(document.body.style.overflow).toBe("hidden");

    const discoverLink = screen.getByRole("link", { name: "Discover" });
    discoverLink.focus();
    expect(document.activeElement).toBe(discoverLink);

    // Rerender with a new onClose identity while open
    rerender(
      <MockAuthProvider>
        <MobileDrawer open={true} onClose={secondClose} />
      </MockAuthProvider>,
    );

    // Focus must stay on discoverLink rather than resetting to close button
    expect(document.activeElement).toBe(discoverLink);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(firstClose).not.toHaveBeenCalled();
    expect(secondClose).toHaveBeenCalledTimes(1);

    rerender(
      <MockAuthProvider>
        <MobileDrawer open={false} onClose={secondClose} />
      </MockAuthProvider>,
    );

    expect(document.body.style.overflow).toBe("clip");
    expect(document.activeElement).toBe(trigger);

    document.body.style.overflow = "";
    trigger.remove();
  });
});

// =====================================================
// MOCK ROLE SWITCHER TESTS
// =====================================================

describe("Public navigation", () => {
  it("releases the drawer scroll lock when the viewport switches to desktop", () => {
    const previousWidth = window.innerWidth;
    const previousOverflow = document.body.style.overflow;
    function DrawerProbe() {
      const [open, setOpen] = React.useState(true);
      return <MockAuthProvider><MobileDrawer open={open} onClose={() => setOpen(false)} /></MockAuthProvider>;
    }
    try {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: 375 });
      document.body.style.overflow = "auto";
      render(<DrawerProbe />);
      expect(document.body.style.overflow).toBe("hidden");
      Object.defineProperty(window, "innerWidth", { configurable: true, value: 1440 });
      fireEvent(window, new Event("resize"));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(document.body.style.overflow).toBe("auto");
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: previousWidth });
      document.body.style.overflow = previousOverflow;
    }
  });

  it("returns through local browser history when possible", () => {
    vi.stubGlobal("navigation", { canGoBack: true });
    try {
      mockBack.mockClear();
      renderWithAuth(<PageBackButton />, { pathname: "/en/discover" });
      fireEvent.click(screen.getByRole("button"));
      expect(mockBack).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("uses the current locale and parent list on a direct detail visit", () => {
    vi.stubGlobal("navigation", { canGoBack: false });
    try {
      mockReplace.mockClear();
      renderWithAuth(<PageBackButton />, { locale: "bn", pathname: "/bn/matches/mock-match-open" });
      fireEvent.click(screen.getByRole("button"));
      expect(mockReplace).toHaveBeenCalledWith("/bn/matches");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("renders the language selector and no account role selector", () => {
    renderWithAuth(<GlobalHeader />);
    expect(screen.getAllByRole("group", { name: "Switch language" })).toHaveLength(1);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});

// =====================================================
// DASHBOARD SIDEBAR & LAYOUT TESTS
// =====================================================

describe("DashboardSidebar", () => {
  it.each([DashboardSidebar, DashboardTabStrip])("links connected Players to persisted notifications", (Navigation) => {
    renderWithAuth(<Navigation connected />, { role: "player", pathname: "/en/dashboard" });
    expect(screen.getByRole("link", { name: "Notifications" })).toHaveAttribute("href", "/en/dashboard/notifications");
    expect(screen.queryByRole("link", { name: "Favourite Facilities" })).not.toBeInTheDocument();
  });

  it("renders player sidebar items with a dedicated profile editor", () => {
    renderWithAuth(<DashboardSidebar />, {
      role: "player",
      pathname: "/en/dashboard",
    });
    const sidebar = screen.getByRole("complementary", {
      name: "Dashboard navigation",
    });

    const links = Array.from(sidebar.querySelectorAll("a"));
    const texts = links.map((el) => el.textContent);
    expect(texts).toContain("Overview");
    expect(texts).toContain("My Matches");
    expect(texts).toContain("My Bookings");
    expect(texts).toContain("Favourite Facilities");
    expect(texts).toContain("Notifications");
    expect(texts).toContain("My Profile");
    expect(texts).toContain("Settings");

    const profileLink = links.find((el) => el.textContent === "My Profile");
    expect(profileLink?.getAttribute("href")).toBe(
      "/en/dashboard/profile",
    );
  });

  it("renders owner sidebar items with interactive multi-facility switcher", () => {
    renderWithAuth(<DashboardSidebar />, {
      role: "owner",
      pathname: "/en/owner/dashboard",
    });
    const sidebar = screen.getByRole("complementary", {
      name: "Dashboard navigation",
    });

    const facilitySelect = sidebar.querySelector(
      "#facility-switcher",
    ) as HTMLSelectElement;
    expect(facilitySelect).toBeTruthy();
    expect(facilitySelect.options.length).toBe(2);

    fireEvent.change(facilitySelect, {
      target: { value: facilitySelect.options[1]?.value },
    });
    expect(facilitySelect.value).toBe(facilitySelect.options[1]?.value);

    const texts = Array.from(sidebar.querySelectorAll("a")).map(
      (el) => el.textContent,
    );
    expect(texts).toContain("Overview");
    expect(texts).toContain("Bookings");
    expect(texts).toContain("Availability");
    expect(texts).toContain("Promotions");
    expect(texts).toContain("Analytics");
    expect(texts).toContain("Settings");
  });

  it("shows the full Super Admin sidebar", () => {
    renderWithAuth(<DashboardSidebar />, {
      role: "super_admin",
      pathname: "/en/admin/dashboard",
    });
    const adminSidebar = screen.getByRole("complementary", {
      name: "Dashboard navigation",
    });
    const adminTexts = Array.from(adminSidebar.querySelectorAll("a")).map(
      (el) => el.textContent,
    );
    expect(adminTexts).toContain("User Management");
    expect(adminTexts).toContain("Platform Analytics");
  });

  it("renders Bangla sidebar labels when locale is bn", () => {
    renderWithAuth(<DashboardSidebar />, {
      role: "player",
      locale: "bn",
      pathname: "/bn/dashboard",
    });
    const sidebar = screen.getByRole("complementary", {
      name: "ড্যাশবোর্ড নেভিগেশন",
    });
    const texts = Array.from(sidebar.querySelectorAll("a")).map(
      (el) => el.textContent,
    );
    expect(texts).toContain("সংক্ষিপ্ত বিবরণ");
    expect(texts).toContain("আমার ম্যাচ");
    expect(texts).toContain("আমার বুকিং");
  });
});

describe("DashboardTabStrip & DashboardLayout", () => {
  it("renders role-appropriate tab counts on mobile tab strip", () => {
    const { unmount } = renderWithAuth(<DashboardTabStrip />, {
      role: "player",
    });
    expect(
      screen
        .getByRole("navigation", { name: "Dashboard navigation" })
        .querySelectorAll("a").length,
    ).toBe(7);
    unmount();

    const { unmount: unmountOwner } = renderWithAuth(<DashboardTabStrip />, {
      role: "owner",
    });
    expect(
      screen
        .getByRole("navigation", { name: "Dashboard navigation" })
        .querySelectorAll("a").length,
    ).toBe(6);
    unmountOwner();

    renderWithAuth(<DashboardTabStrip />, { role: "super_admin" });
    expect(
      screen
        .getByRole("navigation", { name: "Dashboard navigation" })
        .querySelectorAll("a").length,
    ).toBe(7);
  });

  it("renders DashboardLayout with sidebar and main content", () => {
    renderWithAuth(
      <DashboardLayout>
        <div data-testid="dashboard-content">Content</div>
      </DashboardLayout>,
      { role: "player" },
    );
    expect(screen.getByTestId("dashboard-content")).toBeTruthy();
    expect(
      screen.getByRole("complementary", { name: "Dashboard navigation" }),
    ).toBeTruthy();
  });
});

// =====================================================
// BREADCRUMBS & FOOTER TESTS
// =====================================================

describe("Breadcrumbs & Footer", () => {
  it("renders Breadcrumbs with Home link and aria-current=page on last item", () => {
    renderWithAuth(
      <Breadcrumbs
        items={[{ label: "Discover", href: "/discover" }, { label: "Dhaka" }]}
      />,
    );
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(nav).toBeTruthy();
    const homeLink = screen.getByRole("link", { name: "Home" });
    expect(homeLink.getAttribute("href")).toBe("/en");
    const current = screen.getByText("Dhaka");
    expect(current.getAttribute("aria-current")).toBe("page");
  });

  it("renders Footer with brand and nav links, and no preview/demo notice, in en and bn", () => {
    const { unmount } = renderWithAuth(<Footer />, { locale: "en" });
    expect(screen.getByRole("contentinfo")).toBeTruthy();
    expect(screen.getByText("PlayFinder AI")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Discover" })).toBeTruthy();
    expect(screen.queryByText(/demonstration|preview session|mock/i)).toBeNull();
    unmount();

    renderWithAuth(<Footer />, { locale: "bn" });
    expect(screen.getByRole("contentinfo")).toBeTruthy();
    expect(
      screen.getByText("PlayFinder AI — ধাপ ১.৩ ইউআই ভিত্তি"),
    ).toBeTruthy();
  });
});

// =====================================================
// MOCK AUTH CONTEXT TESTS
// =====================================================

describe("MockAuthContext", () => {
  it("defaults to guest session and switches roles via setRole", () => {
    function TestConsumer() {
      const { session, setRole } = useMockAuth();
      return (
        <div>
          <div data-testid="role">{session.role}</div>
          <div data-testid="auth">
            {session.isAuthenticated ? "true" : "false"}
          </div>
          <button onClick={() => setRole("player")}>switch</button>
        </div>
      );
    }

    render(
      <MockAuthProvider>
        <TestConsumer />
      </MockAuthProvider>,
    );

    expect(screen.getByTestId("role").textContent).toBe("guest");
    expect(screen.getByTestId("auth").textContent).toBe("false");

    fireEvent.click(screen.getByText("switch"));

    expect(screen.getByTestId("role").textContent).toBe("player");
    expect(screen.getByTestId("auth").textContent).toBe("true");
  });

  it("throws when useMockAuth is used outside provider", () => {
    function BadConsumer() {
      useMockAuth();
      return null;
    }

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<BadConsumer />)).toThrow(
      "useMockAuth must be used within a MockAuthProvider",
    );
    spy.mockRestore();
  });
});
