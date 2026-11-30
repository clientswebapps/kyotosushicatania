import { createContext, useContext, useState, useCallback } from "react";

const ReservationModalContext = createContext({
  isOpen: false,
  openReservationModal: () => {},
  closeReservationModal: () => {},
});

export function ReservationModalProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);

  const openReservationModal = useCallback(() => {
    setIsOpen(true);
  }, []);

  const closeReservationModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <ReservationModalContext.Provider
      value={{ isOpen, openReservationModal, closeReservationModal }}
    >
      {children}
    </ReservationModalContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useReservationModal() {
  return useContext(ReservationModalContext);
}
