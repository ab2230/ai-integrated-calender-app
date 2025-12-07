'use client';
import { useState, useEffect } from 'react';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enUS } from 'date-fns/locale';
import { Appointment } from '@/types/appointment';
import { supabase } from '@/lib/supabase';
import MockCallModal from './MockCallModal';
import 'react-big-calendar/lib/css/react-big-calendar.css';

const locales = { 'en-US': enUS };
const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

export default function CalendarComponent() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    const { data } = await supabase.from('appointments').select('*');
    if (data) {
      setAppointments(
        data.map((apt: Appointment) => ({
          ...apt,
          appointment_time: new Date(apt.appointment_time),
        }))
      );
    }
  };

  const handleSelectEvent = (event: any) => {
    const apt = appointments.find((a) => a.id === event.id);
    if (apt) {
      setSelectedAppointment(apt);
      setShowModal(true);
    }
  };

  const refreshCalendar = () => {
    fetchAppointments();
    setShowModal(false);
  };

  const events = appointments.map((apt) => ({
    id: apt.id,
    title: `${apt.patient_name} (${apt.status})`,
    start: apt.appointment_time,
    end: apt.appointment_time,
    status: apt.status,
  }));

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold mb-4">Appointment Calendar</h1>
      <Calendar
        localizer={localizer}
        events={events}
        startAccessor="start"
        endAccessor="end"
        style={{ height: 500 }}
        onSelectEvent={handleSelectEvent}
        eventPropGetter={(event) =>
          event.status === 'confirmed'
            ? { style: { backgroundColor: 'green' } }
            : event.status === 'updated'
            ? { style: { backgroundColor: 'orange' } }
            : { style: { backgroundColor: 'red' } }
        }
      />
      {showModal && selectedAppointment && (
        <MockCallModal
          appointment={selectedAppointment}
          onClose={refreshCalendar}
        />
      )}
    </div>
  );
}