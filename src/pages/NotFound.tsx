import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { reportError } from "@/lib/errorReporter";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    reportError(
      new Error(`404 Not Found: ${location.pathname}`),
      { 
        page: 'NotFound',
        pathname: location.pathname 
      }
    );
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-4">404</h1>
        <p className="text-xl text-gray-600 mb-4">Oops! Page not found</p>
        <a href="/" className="font-bold text-navy underline decoration-contour underline-offset-4 hover:decoration-current">
          Return to Home
        </a>
      </div>
    </div>
  );
};

export default NotFound;
