import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { X, Clock } from "lucide-react";
import { useReservationModal } from "../../context/ReservationModalContext";
import { OPENING_HOURS_DISPLAY } from "../../config/openingHours";
import ReservationForm from "./ReservationForm";
import "../../styles/reservation-modal.css";

export default function ReservationModal() {
  const { isOpen, closeReservationModal } = useReservationModal();
  const prefersReducedMotion = useReducedMotion();
  const location = useLocation();
  const prevPathRef = useRef(location.pathname);

  // Close modal automatically if the user navigates (e.g. browser Back/Forward)
  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      if (isOpen) {
        closeReservationModal();
      }
    }
  }, [location.pathname, isOpen, closeReservationModal]);

  useEffect(() => {
    if (!isOpen) return undefined;

    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        closeReservationModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, closeReservationModal]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="reservation-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reservation-modal-title"
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={closeReservationModal}
        >
          <motion.div
            className="reservation-modal-dialog"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="reservation-modal-header">
              <div className="reservation-modal-header-text">
                <span className="reservation-modal-eyebrow">Kyō-To Sushi Catania</span>
                <h2 id="reservation-modal-title" className="reservation-modal-title">
                  Reserve Your Table
                </h2>
                <p className="reservation-modal-subtitle">
                  Fill out the form and we will confirm your reservation
                </p>
              </div>
              <button
                type="button"
                className="reservation-modal-close"
                onClick={closeReservationModal}
                aria-label="Close reservation modal"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>

            <div className="reservation-modal-hours" aria-label="Opening hours">
              <Clock size={14} className="reservation-modal-hours-icon" aria-hidden="true" />
              <div className="reservation-modal-hours-list">
                {OPENING_HOURS_DISPLAY.map((h) => (
                  <span key={h.days} className="reservation-modal-hours-pill">
                    <strong>{h.days}:</strong>{" "}
                    <span className={h.isClosed ? "contact__hours-closed" : ""}>
                      {h.times}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            <div className="reservation-modal-body">
              <ReservationForm idPrefix="modal-res" onClose={closeReservationModal} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
