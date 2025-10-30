import { menuApi } from "@/lib/api/menu.api";
import { MenuPageClient } from "./components/MenuPageClient";
import { ErrorDisplay } from "@/components/error/ErrorDisplay";

interface MenuPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function MenuPage({ searchParams }: MenuPageProps) {
  try {
    // Await searchParams (Next.js 15 requirement)
    const params = await searchParams;

    // Ambil query dan category dari searchParams
    const q = Array.isArray(params?.q) ? params?.q[0] : params?.q ?? "";
    const category = Array.isArray(params?.category)
      ? params?.category[0]
      : params?.category ?? "";

    // Server-side fetch
    const categories = await menuApi.getCustomerMenu();

    return (
      <MenuPageClient
        initialCategories={categories}
        searchParams={{ q, category }}
      />
    );
  } catch (error) {
    return <ErrorDisplay error={error} variant="fullpage" />;
  }
}
