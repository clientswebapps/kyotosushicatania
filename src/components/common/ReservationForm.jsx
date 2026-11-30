import { useState, useMemo, useRef, useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Clock, Send, Users, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { useCollection, useAddDocument } from "../../hooks/useFirestore";
import { doc, setDoc, runTransaction } from "firebase/firestore";
import { db, auth } from "../../firebase/config";
import {
  isWeeklyClosedDate,
  parseLocalDate,
} from "../../config/openingHours";
import "../../styles/contact.css";

/**
 * Deterministic, privacy-preserving reservation ID for atomic server-side
 * duplicate prevention (works across HTTPS, localhost, and LAN HTTP).
 */
const hashString32 = (str, seed) => {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
};

const buildReservationDocId = (date, time, email) => {
  const normalizedKey = `${date.trim()}|${time.trim()}|${email.trim().toLowerCase()}`;
  const h1 = hashString32(normalizedKey, 0x811c9dc5);
  const h2 = hashString32(normalizedKey, 0x9e3779b9);
  const h3 = hashString32(normalizedKey.split("").reverse().join(""), 0x85ebca6b);
  const safeTime = time.trim().replace(/[^0-9]/g, "");
  return `res_${date.trim()}_${safeTime}_${h1}${h2}${h3}`;
};

const validateReservationTime = (dateStr, timeStr, closedDatesMap = {}) => {
  if (closedDatesMap[dateStr]) {
    return `Kyō-To è chiuso in questa data (${closedDatesMap[dateStr]}). Ti invitiamo a selezionare un'altra data.`;
  }

  const selectedDate = parseLocalDate(dateStr);
  if (!selectedDate) {
    return "Please select a valid date.";
  }
  const dayOfWeek = selectedDate.getDay(); // 0 is Sunday, 1 is Monday, etc.

  if (isWeeklyClosedDate(selectedDate)) {
    return "Kyō-To is closed on Tuesdays (weekly day off). Please select another date.";
  }

  if (!timeStr || !timeStr.includes(":")) {
    return "Please select a valid time.";
  }

  // Convert selected time "HH:MM" to a value we can compare (e.g. 18.5 for 18:30)
  const [hours, minutes] = timeStr.split(":").map(Number);
  const timeVal = hours + minutes / 60;

  // Check if date is in the past
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (selectedDate < today) {
    return "The selected date is in the past. Please select a valid date.";
  }

  if (selectedDate.getTime() === today.getTime()) {
    const now = new Date();
    const nowHours = now.getHours();
    const nowMinutes = now.getMinutes();
    const nowTimeVal = nowHours + nowMinutes / 60;
    if (timeVal <= nowTimeVal + 0.5) {
      return "For same-day reservations, please book at least 30 minutes in advance, or call the restaurant directly.";
    }
  }

  // Monday, Wednesday - Friday Opening Hours: 18:00 - 23:30 (18.0 to 23.5)
  if (dayOfWeek >= 1 && dayOfWeek <= 5) {
    if (timeVal < 18.0 || timeVal > 23.5) {
      return "On Monday and Wednesday to Friday, Kyō-To is only open for dinner from 18:00 to 23:30.";
    }
  } else {
    // Saturday & Sunday Opening Hours: 12:30 - 15:00 (12.5 to 15.0) AND 18:00 - 23:30 (18.0 to 23.5)
    const isLunch = timeVal >= 12.5 && timeVal <= 15.0;
    const isDinner = timeVal >= 18.0 && timeVal <= 23.5;
    if (!isLunch && !isDinner) {
      return "Kyō-To is open on Saturday and Sunday for lunch (12:30 - 15:00) and dinner (18:00 - 23:30). Please select a time within these slots.";
    }
  }
  return null;
};

const formatDateString = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const formatDateLabel = (dateStr) => {
  if (!dateStr) return "";
  const date = parseLocalDate(dateStr);
  if (!date) return "";
  return date.toLocaleDateString("it-IT", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const getTimeSlots = (dateStr, closedDatesMap = {}) => {
  if (!dateStr || (closedDatesMap && closedDatesMap[dateStr])) return [];
  const selectedDate = parseLocalDate(dateStr);
  if (!selectedDate || isWeeklyClosedDate(selectedDate)) return [];
  const dayOfWeek = selectedDate.getDay();

  const lunchSlots = ["12:30", "13:00", "13:30", "14:00", "14:30"];
  const dinnerSlots = [
    "18:00", "18:30", "19:00", "19:30", "20:00", "20:30",
    "21:00", "21:30", "22:00", "22:30", "23:00",
  ];

  let slots = dayOfWeek >= 1 && dayOfWeek <= 5
    ? [...dinnerSlots]
    : [...lunchSlots, ...dinnerSlots];

  // Filter out past slots for same-day bookings
  const todayStr = formatDateString(new Date());
  if (dateStr === todayStr) {
    const now = new Date();
    const nowTimeVal = now.getHours() + now.getMinutes() / 60;

    slots = slots.filter((slot) => {
      const [h, m] = slot.split(":").map(Number);
      const slotTimeVal = h + m / 60;
      return slotTimeVal > nowTimeVal + 0.5;
    });
  }
  return slots;
};

const getDaysInMonth = (date) => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  let startDay = firstDay.getDay();
  // Adjust so Monday is index 0 and Sunday is index 6
  startDay = startDay === 0 ? 6 : startDay - 1;

  const totalDays = lastDay.getDate();
  const days = [];

  for (let i = 0; i < startDay; i++) {
    days.push(null);
  }

  for (let i = 1; i <= totalDays; i++) {
    days.push(new Date(year, month, i));
  }

  return days;
};

export default function ReservationForm({
  idPrefix = "res",
  onClose = null,
}) {
  const prefersReducedMotion = useReducedMotion();
  const { data: closedDates = [], loading: closedDatesLoading } = useCollection("closedDates", {
    orderByField: null,
    realtime: true,
  });
  const { addDocument, loading: submitting } = useAddDocument("reservations");

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    date: "",
    time: "",
    partySize: 2,
    notes: "",
  });

  const closedDatesMap = useMemo(() => {
    const map = {};
    closedDates.forEach((item) => {
      if (item.date) {
        map[item.date] = item.reason || "Chiusura / Ferie";
      }
    });
    return map;
  }, [closedDates]);

  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Synchronous mutex to prevent double-submit races before React re-renders
  const submittingRef = useRef(false);
  // Prevent post-await state updates if the modal closes mid-submission
  const isMountedRef = useRef(true);
  // In-memory fallback set when Firebase is not configured
  const localSubmittedKeysRef = useRef(new Set());

  const touchStartXRef = useRef(null);
  const touchStartYRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const isCurrentOrPastMonth = useMemo(() => {
    const now = new Date();
    return (
      currentMonth.getFullYear() < now.getFullYear() ||
      (currentMonth.getFullYear() === now.getFullYear() &&
        currentMonth.getMonth() <= now.getMonth())
    );
  }, [currentMonth]);

  const handlePrevMonth = () => {
    if (isCurrentOrPastMonth) return;
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleCalendarTouchStart = (e) => {
    const touch = e.touches?.[0];
    if (!touch) return;
    touchStartXRef.current = touch.clientX;
    touchStartYRef.current = touch.clientY;
  };

  const handleCalendarTouchEnd = (e) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const touch = e.changedTouches?.[0];
    if (!touch) return;

    const deltaX = touch.clientX - touchStartXRef.current;
    const deltaY = touch.clientY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;

    // Require clear horizontal swipe intent (> 45px and mostly horizontal)
    if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      if (deltaX < 0) {
        handleNextMonth();
      } else {
        handlePrevMonth();
      }
    }
  };

  const handleSelectDate = (date) => {
    setFormData((prev) => ({
      ...prev,
      date: formatDateString(date),
      time: "",
    }));
    setError(null);
    setShowCalendar(false);
  };

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const availableTimeSlots = useMemo(() => {
    if (!formData.date) return [];
    return getTimeSlots(formData.date, closedDatesMap);
  }, [formData.date, closedDatesMap]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitting || submitting) return;

    if (closedDatesLoading) {
      setError("Checking restaurant availability. Please try again in a moment.");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setError(null);

    try {
      const cleanedData = {
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        date: formData.date.trim(),
        time: formData.time.trim(),
        partySize: Number(formData.partySize),
        notes: formData.notes.trim(),
      };

      // 1. Time-slot & closure validation (recomputed fresh at submit time)
      const freshSlots = getTimeSlots(cleanedData.date, closedDatesMap);
      if (
        cleanedData.date &&
        !closedDatesMap[cleanedData.date] &&
        !isWeeklyClosedDate(cleanedData.date) &&
        freshSlots.length === 0
      ) {
        if (isMountedRef.current) {
          setError("No more time slots are available for this date. Please select another date.");
        }
        return;
      }

      const timeValidationError = validateReservationTime(
        cleanedData.date,
        cleanedData.time,
        closedDatesMap
      );
      if (timeValidationError) {
        if (isMountedRef.current) {
          setError(timeValidationError);
        }
        return;
      }

      const payload = {
        ...cleanedData,
        status: "pending",
        createdAt: new Date().toISOString(),
      };

      const reservationDocId = buildReservationDocId(
        cleanedData.date,
        cleanedData.time,
        cleanedData.email
      );

      // 2. Atomic race-condition-free write with server-side duplicate prevention
      const isFirebaseConfigured = !!import.meta.env.VITE_FIREBASE_PROJECT_ID && !!db;
      if (isFirebaseConfigured) {
        const docRef = doc(db, "reservations", reservationDocId);

        if (auth?.currentUser) {
          // Authenticated admin testing the public form: use an atomic transaction
          // so we never overwrite an existing reservation document.
          await runTransaction(db, async (tx) => {
            const existing = await tx.get(docRef);
            if (existing.exists()) {
              const dupErr = new Error("DUPLICATE_RESERVATION");
              dupErr.code = "duplicate-reservation";
              throw dupErr;
            }
            tx.set(docRef, payload);
          });
        } else {
          // Public guest: Firestore rules allow `create` only when the doc does not
          // exist, and deny `update` atomically with `permission-denied` if another
          // concurrent/previous request already created this deterministic slot ID.
          await setDoc(docRef, payload);
        }
      } else {
        if (localSubmittedKeysRef.current.has(reservationDocId)) {
          const dupErr = new Error("DUPLICATE_RESERVATION");
          dupErr.code = "duplicate-reservation";
          throw dupErr;
        }
        await addDocument(payload);
        localSubmittedKeysRef.current.add(reservationDocId);
      }

      if (isMountedRef.current) {
        setSubmitted(true);
        setShowCalendar(false);
        setFormData({
          name: "",
          email: "",
          phone: "",
          date: "",
          time: "",
          partySize: 2,
          notes: "",
        });
      }
    } catch (err) {
      if (isMountedRef.current) {
        if (
          err?.code === "duplicate-reservation" ||
          err?.code === "permission-denied" ||
          err?.message === "DUPLICATE_RESERVATION"
        ) {
          setError(
            "A reservation request with this email already exists for this date and time. Please call us if you need to modify it."
          );
        } else {
          setError("An error occurred. Please try again or call us directly.");
        }
      }
    } finally {
      submittingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  if (submitted) {
    return (
      <motion.div
        className="reservation-success"
        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
      >
        <span className="reservation-success-icon" aria-hidden="true">✓</span>
        <h3>Reservation Received!</h3>
        <p>
          We will confirm via email or phone. Thank you for choosing Kyō-To!
        </p>
        <div className="reservation-success-actions">
          <button
            type="button"
            className="btn btn-gold-outline"
            onClick={() => setSubmitted(false)}
          >
            New Reservation
          </button>
          {onClose && (
            <button
              type="button"
              className="reservation-close-secondary-btn"
              onClick={onClose}
            >
              Done
            </button>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="reservation-form">
      <div className="form-group">
        <label htmlFor={`${idPrefix}-name`}>Full Name</label>
        <input
          id={`${idPrefix}-name`}
          type="text"
          name="name"
          value={formData.name}
          onChange={handleChange}
          required
          autoComplete="name"
          placeholder="Your name"
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor={`${idPrefix}-email`}>Email</label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
            autoComplete="email"
            placeholder="email@example.com"
          />
        </div>
        <div className="form-group">
          <label htmlFor={`${idPrefix}-phone`}>Phone</label>
          <input
            id={`${idPrefix}-phone`}
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            required
            autoComplete="tel"
            placeholder="+39 ..."
          />
        </div>
      </div>

      <div className="form-row form-row--datetime">
        <div className="form-group form-group--date">
          <label htmlFor={`${idPrefix}-date-trigger`}>
            <Calendar size={14} aria-hidden="true" /> Date
          </label>
          <button
            id={`${idPrefix}-date-trigger`}
            type="button"
            disabled={closedDatesLoading}
            className={`custom-datepicker-trigger ${showCalendar ? "is-open" : ""}`}
            aria-expanded={showCalendar}
            onClick={() => setShowCalendar((prev) => !prev)}
          >
            <span>
              {closedDatesLoading
                ? "Loading available dates..."
                : formData.date
                  ? formatDateLabel(formData.date)
                  : "Select a date..."}
            </span>
          </button>

          {formData.date &&
            (closedDatesMap[formData.date] || isWeeklyClosedDate(formData.date)) && (
              <p className="res-closed-notice">
                ⚠️{" "}
                {closedDatesMap[formData.date]
                  ? `Siamo chiusi in questa data (${closedDatesMap[formData.date]}). Seleziona un'altra data.`
                  : "Siamo chiusi il martedì (giorno di riposo settimanale). Seleziona un'altra data."}
              </p>
            )}
        </div>

        {showCalendar && (
          <div
            className="calendar-inline-panel"
            role="region"
            aria-label="Choose reservation date"
            onTouchStart={handleCalendarTouchStart}
            onTouchEnd={handleCalendarTouchEnd}
          >
            <div className="calendar-popover-header">
              <button
                type="button"
                className="cal-nav-btn"
                onClick={handlePrevMonth}
                disabled={isCurrentOrPastMonth}
                aria-label="Previous month"
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <span className="cal-current-month">
                {currentMonth.toLocaleDateString("it-IT", {
                  month: "long",
                  year: "numeric",
                })}
              </span>
              <button
                type="button"
                className="cal-nav-btn"
                onClick={handleNextMonth}
                aria-label="Next month"
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="calendar-popover-weekdays">
              {["Lu", "Ma", "Me", "Gi", "Ve", "Sa", "Do"].map((d) => (
                <span key={d} className="cal-weekday">
                  {d}
                </span>
              ))}
            </div>

            <div className="calendar-popover-days">
              {(() => {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const todayStr = formatDateString(today);
                return getDaysInMonth(currentMonth).map((day, idx) => {
                  if (!day) {
                    return <span key={`empty-${idx}`} className="cal-day empty" />;
                  }

                  const dayStr = formatDateString(day);
                  const holidayReason = closedDatesMap[dayStr];
                  const isHoliday = !!holidayReason;
                  const isWeeklyClosed = isWeeklyClosedDate(day);
                  const isClosed = isHoliday || isWeeklyClosed;

                  const isPast = day < today;
                  const isSelected = formData.date === dayStr;
                  const isToday = dayStr === todayStr;
                  const isDisabled = isPast || isClosed;
                  const closedTitle = isHoliday
                    ? `Chiuso: ${holidayReason}`
                    : isWeeklyClosed
                      ? "Chiuso: Giorno di riposo settimanale"
                      : undefined;

                  return (
                    <button
                      key={day.getTime()}
                      type="button"
                      disabled={isDisabled}
                      title={closedTitle}
                      aria-label={`${day.toLocaleDateString("it-IT", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                      })}${isClosed ? " (Chiuso)" : ""}`}
                      className={`cal-day-btn ${isPast ? "past" : ""} ${!isPast && isClosed ? "holiday" : ""} ${isSelected ? "selected" : ""} ${isToday ? "today" : ""}`}
                      onClick={() => handleSelectDate(day)}
                    >
                      <span>{day.getDate()}</span>
                      {!isPast && isClosed && (
                        <span className="cal-holiday-indicator" aria-hidden="true" />
                      )}
                    </button>
                  );
                });
              })()}
            </div>

            <div className="calendar-popover-legend">
              <div className="cal-legend-item">
                <span className="cal-legend-dot today-dot" />
                <span>Oggi</span>
              </div>
              <div className="cal-legend-item">
                <span className="cal-legend-dot holiday-dot" />
                <span>Chiuso / Ferie</span>
              </div>
            </div>
          </div>
        )}

        <div className="form-group form-group--time">
          <label htmlFor={`${idPrefix}-time`}>
            <Clock size={14} aria-hidden="true" /> Time
          </label>
          <select
            id={`${idPrefix}-time`}
            name="time"
            value={formData.time}
            onChange={handleChange}
            required
            disabled={
              !formData.date ||
              !!closedDatesMap[formData.date] ||
              isWeeklyClosedDate(formData.date) ||
              availableTimeSlots.length === 0
            }
          >
            <option value="">
              {formData.date && availableTimeSlots.length === 0
                ? "No slots available today"
                : "Select a time..."}
            </option>
            {availableTimeSlots.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-group">
        <label htmlFor={`${idPrefix}-party`}>
          <Users size={14} aria-hidden="true" /> Number of Guests
        </label>
        <select
          id={`${idPrefix}-party`}
          name="partySize"
          value={formData.partySize}
          onChange={handleChange}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? "guest" : "guests"}
            </option>
          ))}
          <option value="11">More than 10 (specify in notes)</option>
        </select>
      </div>

      <div className="form-group">
        <label htmlFor={`${idPrefix}-notes`}>Note</label>
        <textarea
          id={`${idPrefix}-notes`}
          name="notes"
          value={formData.notes}
          onChange={handleChange}
          placeholder="Allergies, special occasions, requests..."
          rows={3}
        />
      </div>

      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}

      <button
        type="submit"
        className="reservation-submit-btn"
        disabled={isSubmitting || submitting || closedDatesLoading}
      >
        <Send size={18} aria-hidden="true" />
        <span>
          {isSubmitting || submitting ? "Submitting..." : "Submit Reservation"}
        </span>
      </button>
    </form>
  );
}
