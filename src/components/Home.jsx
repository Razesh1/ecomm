import { Link } from "react-router-dom";
import Navbar from "./Navbar";
import Products from "./Products";
import "./Home.css";

const Home = () => {
  return (
    <div>
      <Navbar />

      <section className="homeHero">
        <div className="container">
          <div className="homeHeroInner">
            <div>
              <div className="homeKicker">Online shopping made simple</div>
              <h1 className="homeTitle">Find what you need, then checkout with confidence.</h1>
              <p className="homeSubtitle">
                Browse the catalog, review product details, and track every order from one clear account area.
              </p>

              <div className="homeCtas">
                <Link to="/products" className="btn btnPrimary">
                  Explore products
                </Link>
                <Link to="/cart" className="btn btnSecondary">
                  Go to cart
                </Link>
              </div>

              <div className="homeStats" aria-label="Store highlights">
                <div className="homeStat">
                  <div className="homeStatNum">Live stock</div>
                  <div className="homeStatLabel">Accurate cart quantities</div>
                </div>
                <div className="homeStat">
                  <div className="homeStatNum">Flexible payment</div>
                  <div className="homeStatLabel">COD, QR, and eSewa</div>
                </div>
                <div className="homeStat">
                  <div className="homeStatNum">Order history</div>
                  <div className="homeStatLabel">Clear status updates</div>
                </div>
              </div>
            </div>

            <aside className="homeHeroPanel">
              <span className="homePanelLabel">Today in store</span>
              <strong>Browse fresh catalog items</strong>
              <p>Use product search, stock status, and delivery details to make a quick decision.</p>
              <Link to="/products" className="homeLink">
                View catalog
              </Link>
            </aside>
          </div>

          <div className="homeTrustStrip" aria-label="Why shoppers like this store">
            <div className="homeTrustItem">
              <span className="homeTrustTitle">Reliable delivery zones</span>
              <span className="homeTrustText">See fee and ETA before checkout</span>
            </div>
            <div className="homeTrustItem">
              <span className="homeTrustTitle">Order timeline</span>
              <span className="homeTrustText">Track each stage from payment to delivery</span>
            </div>
            <div className="homeTrustItem">
              <span className="homeTrustTitle">Multiple payments</span>
              <span className="homeTrustText">Use COD, QR, or eSewa checkout</span>
            </div>
          </div>
        </div>
      </section>

      <section className="homeSection">
        <div className="container">
          <div className="homeSectionHeader">
            <h2 className="homeSectionTitle">Popular right now</h2>
            <p className="homeSectionSub">Browse the latest items from our catalog.</p>
          </div>
        </div>
        <Products embedded />
      </section>

      <section className="homeFeatureSection">
        <div className="container">
          <div className="homeFeatureGrid">
            <article className="homeFeatureCard">
              <h3>Simple checkout</h3>
              <p>Structured delivery details and clear payment method selection reduce friction.</p>
            </article>
            <article className="homeFeatureCard">
              <h3>Customer-first tracking</h3>
              <p>Order and payment status are visible in one place to reduce confusion.</p>
            </article>
            <article className="homeFeatureCard">
              <h3>Admin-ready operations</h3>
              <p>Product, order, and user management tools help teams run the store efficiently.</p>
            </article>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
