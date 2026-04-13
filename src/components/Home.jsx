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
              <div className="homeKicker">Fresh picks every week</div>
              <h1 className="homeTitle">A faster, friendlier way to shop online</h1>
              <p className="homeSubtitle">
                Discover products quickly, checkout in minutes, and track every order with clarity.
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
                  <div className="homeStatNum">Secure login</div>
                  <div className="homeStatLabel">Protected account access</div>
                </div>
                <div className="homeStat">
                  <div className="homeStatNum">Live stock</div>
                  <div className="homeStatLabel">Accurate cart quantities</div>
                </div>
                <div className="homeStat">
                  <div className="homeStatNum">Smooth checkout</div>
                  <div className="homeStatLabel">COD, QR, and eSewa</div>
                </div>
              </div>
            </div>

            <div className="homeHeroCard card">
              <div className="homeHeroCardPad">
                <div className="homeHeroCardTitle">Shop smarter</div>
                <ul className="homeTips">
                  <li>Use search in the top bar for instant filtering.</li>
                  <li>Check stock and details before adding to cart.</li>
                  <li>Track status updates from your order history.</li>
                </ul>
                <div className="homeHeroCardFoot">
                  <span className="helpText">Team member?</span>
                  <Link to="/admin/dashboard" className="homeLink">
                    Open dashboard
                  </Link>
                </div>
              </div>
            </div>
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
              <h3>Clean checkout</h3>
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
