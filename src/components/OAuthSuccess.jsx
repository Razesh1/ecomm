import { useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/authContext";

const OAuthSuccess = () => {
  const { fetchNewAccessToken } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    const completeLogin = async () => {
      const token = await fetchNewAccessToken();
      if (!token) navigate("/login", { replace: true });
      else navigate("/", { replace: true });
    };

    completeLogin();
  }, [fetchNewAccessToken, navigate]);

  return (
    <div className="page">
      <div className="container">
        <div style={{ display: "grid", placeItems: "center", padding: "26px 0" }}>
          <div className="card cardPad" style={{ maxWidth: 520, width: "100%" }}>
            <div className="pageTitle">Signing you in</div>
            <div className="pageSubtitle">Please wait a moment...</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OAuthSuccess;
