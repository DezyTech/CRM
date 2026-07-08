import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://njdtpdtcchrrwnumgbwm.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5qZHRwZHRjY2hycndudW1nYndtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMyNjM3ODEsImV4cCI6MjA5ODgzOTc4MX0.euKlLU6DTea81sspj9ChK4VQPGY1yHaMAowNC3vPEXM';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testConnection() {
  console.log("Testing connection...");
  const { data, error } = await supabase.from('employees').select('id, full_name, email, role');
  
  if (error) {
    console.error('Connection failed! Error:', error.message);
  } else {
    console.log('Connection successful! Data retrieved:', data);
  }
}

testConnection();