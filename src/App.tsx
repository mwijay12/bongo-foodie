import { Suspense, lazy, useLayoutEffect } from "react";
import { createHashRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import Shell from "./components/Shell";

/*
 * Pages load when their route is first opened, so the home page download
 * carries only the shell, the story and the shop's everyday code.
 */
const Home = lazy(() => import("./pages/Home"));
const MenuPage = lazy(() => import("./pages/Menu"));
const DishPage = lazy(() => import("./pages/DishPage"));
const CartPage = lazy(() => import("./pages/Cart"));
const Checkout = lazy(() => import("./pages/Checkout"));
const OrdersPage = lazy(() => import("./pages/Orders").then((m) => ({ default: m.OrdersPage })));
const OrderPage = lazy(() => import("./pages/Orders").then((m) => ({ default: m.OrderPage })));
const ChefPage = lazy(() => import("./pages/Chef"));
const DarPage = lazy(() => import("./pages/Info").then((m) => ({ default: m.DarPage })));
const AppPage = lazy(() => import("./pages/Info").then((m) => ({ default: m.AppPage })));
const HelpPage = lazy(() => import("./pages/Info").then((m) => ({ default: m.HelpPage })));
const AccountPage = lazy(() => import("./pages/Info").then((m) => ({ default: m.AccountPage })));
const Lost = lazy(() => import("./pages/Lost"));

/** The kitchen desk is its own app at /admin. Old #/admin links are sent there. */
function AdminRedirect() {
  useLayoutEffect(() => {
    window.location.replace("/admin");
  }, []);
  return null;
}

/** Hash addresses keep every link working on any host and through a hard refresh. */
const router = createHashRouter([
  {
    element: <Shell />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/menyu", element: <MenuPage /> },
      { path: "/menyu/:id", element: <DishPage /> },
      { path: "/kikapu", element: <CartPage /> },
      { path: "/malipo", element: <Checkout /> },
      { path: "/oda", element: <OrdersPage /> },
      { path: "/oda/:id", element: <OrderPage /> },
      { path: "/mpishi", element: <ChefPage /> },
      { path: "/dar", element: <DarPage /> },
      { path: "/app", element: <AppPage /> },
      { path: "/msaada", element: <HelpPage /> },
      { path: "/akaunti", element: <AccountPage /> },
      { path: "/admin", element: <AdminRedirect /> },
      { path: "*", element: <Lost /> },
    ],
  },
]);

export default function App() {
  return (
    <Suspense fallback={null}>
      <RouterProvider router={router} />
    </Suspense>
  );
}
