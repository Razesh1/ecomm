// src/components/ErrorMessage.jsx
const ErrorMessage = ({ message }) => {
  if (!message) return null;
  return (
    <div style={{ color: "red", marginTop: "5px" }}>
      {message}
    </div>
  );
};

export default ErrorMessage;
