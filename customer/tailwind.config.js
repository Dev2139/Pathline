export default {
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
    '../packages/shared-ui/src/**/*.{ts,tsx}',
    '../packages/lab-portal/src/**/*.{ts,tsx}',
    '../packages/admin-portal/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          yellow: '#FFCC00',
          yellowHover: '#F5B800',
          golden: '#A16207',
          light: '#FFF4C2',
          cream: '#FFF9E5',
          ink: '#101828',
          secondary: '#344054',
          muted: '#667085',
          bg: '#F8FAFC',
          border: '#E4E7EC',
          success: '#15803D',
          error: '#DC2626',
          info: '#2563EB',
        },
      },
    },
  },
  plugins: [],
};
