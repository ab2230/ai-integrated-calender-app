export interface Appointment {
  id: string;
  patient_name: string;
  phone: string;
  appointment_time: Date;
  status: 'pending' | 'confirmed' | 'updated';
}