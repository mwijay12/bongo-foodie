import { useEffect } from "react";
import { createHashRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import Shell from "./components/Shell";
import CartPage from "./pages/Cart";
import Checkout from "./pages/Checkout";
import ChefPage from "./pages/Chef";
import DishPage from "./pages/DishPage";
import Home from "./pages/Home";
import { AccountPage, AppPage, DarPage, HelpPage } from "./pages/Info";
import Lost from "./pages/Lost";
import MenuPage from "./pages/Menu";
import { OrderPage, OrdersPage } from "./pages/Orders";

/** The kitchen desk is its own app at /admin. Old #/admin links are sent there. */
function AdminRedirect() {
  useEffect(() => {
    window.location.replace("/admin");
  }, []);
  return <section className="gate"><p>BongoFoodie Kitchen... <a className="link" href="/admin">Open /admin</a></p></section>;
}

/** Hash addresses, because the build is one HTML file and must survive a refresh on any host. */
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
  return <RouterProvider router={router} />;
}
