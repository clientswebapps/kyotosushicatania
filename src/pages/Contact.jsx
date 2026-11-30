import { Helmet } from "react-helmet-async";
import { motion } from "framer-motion";
import { MapPin, Phone, Clock, Mail } from "lucide-react";
import FloatingFood from "../components/home/FloatingFood";
import ReservationForm from "../components/common/ReservationForm";
import { OPENING_HOURS_DISPLAY } from "../config/openingHours";
import "../styles/contact.css";

export default function Contact() {
  return (
    <main className="contact-page">
      <Helmet>
        <title>Contact &amp; Reservations - Kyō-To Sushi Catania</title>
        <meta
          name="description"
          content="Reserve your table at Kyō-To Sushi Catania. Find our location, opening hours, and contact information. Experience the best Japanese cuisine in Catania."
        />
        <meta property="og:title" content="Contact & Reservations - Kyō-To Sushi Catania" />
        <meta
          property="og:description"
          content="Reserve your table at Kyō-To Sushi Catania. Experience the best Japanese cuisine in Catania."
        />
        <meta property="og:url" content="https://www.kyotosushicatania.com/contact" />
      </Helmet>

      {/* Foreground Floating Foods */}
      <FloatingFood
        items={[
          {
            src: "/images/decorations/chopsticks.png",
            position: "right",
            top: "250px",
            size: "lg",
            rotate: "22deg",
          },
          {
            src: "/images/decorations/single-maki.png",
            position: "left",
            top: "700px",
            size: "md",
            rotate: "-8deg",
          },
        ]}
      />

      {/* Background Floating Foods */}
      <FloatingFood
        className="floating-food--behind"
        items={[
          {
            src: "/images/decorations/single-nigiri.png",
            position: "left",
            top: "350px",
            size: "lg",
            rotate: "30deg",
            opacity: 0.12,
          },
          {
            src: "/images/decorations/single-tempura.png",
            position: "right",
            top: "850px",
            size: "lg",
            rotate: "18deg",
            opacity: 0.12,
          },
        ]}
      />

      <div className="contact-page-header">
        <motion.h1
          className="section-title"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          Contact &amp; Reservations
        </motion.h1>
        <div className="section-divider"></div>
        <p className="section-subtitle">
          Reserve your table or come visit us in Catania
        </p>
      </div>

      <div className="contact-page-content">
        <motion.div
          className="contact-info-full"
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          <div className="contact-info-cards">
            <div className="contact-info-card">
              <MapPin size={24} className="contact-icon" />
              <div>
                <h3>Address</h3>
                <p>Via Barone della Bicocca, 14</p>
                <p>95124 Catania CT, Italy</p>
              </div>
            </div>
            <div className="contact-info-card">
              <Phone size={24} className="contact-icon" />
              <div>
                <h3>Phone</h3>
                <p style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <a href="tel:+390952907347">095 290 7347</a>
                  <a href="tel:+393475092264">+39 347 509 2264</a>
                </p>
              </div>
            </div>
            <div className="contact-info-card">
              <Mail size={24} className="contact-icon" />
              <div>
                <h3>Email</h3>
                <p>
                  <a href="mailto:reserve@kyotosushicatania.com">
                    reserve@kyotosushicatania.com
                  </a>
                </p>
              </div>
            </div>
            <div className="contact-info-card">
              <Clock size={24} className="contact-icon" />
              <div>
                <h3>Hours</h3>
                {OPENING_HOURS_DISPLAY.map((h) => (
                  <p key={h.days}>
                    {h.days}:{" "}
                    {h.isClosed ? (
                      <span className="contact__hours-closed">{h.times}</span>
                    ) : (
                      h.times
                    )}
                  </p>
                ))}
              </div>
            </div>
          </div>

          <div className="contact-map-full">
            <iframe
              src="https://maps.google.com/maps?q=Via%20Barone%20della%20Bicocca,%2014,%20Catania&t=&z=17&ie=UTF8&iwloc=&output=embed"
              width="100%"
              height="350"
              style={{ border: 0, borderRadius: "16px" }}
              allowFullScreen=""
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="Kyō-To Sushi Catania Location"
            ></iframe>
          </div>
        </motion.div>

        <motion.div
          className="contact-reservation-form"
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <h2>Reserve Your Table</h2>
          <p className="reservation-subtitle">
            Fill out the form and we will confirm your reservation
          </p>

          <ReservationForm idPrefix="page-res" />
        </motion.div>
      </div>
    </main>
  );
}
