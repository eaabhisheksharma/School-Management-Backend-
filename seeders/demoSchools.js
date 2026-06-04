// seeders/demo.js
const models = require('../models');
(async () => {
  const school = await models.School.create({
    school_name: 'Demo School',
    email: 'admin@demo.com',
    phone: '9876543210'
  });
  console.log('✅ Demo school created:', school.school_name);
})();
