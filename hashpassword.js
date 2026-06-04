const bcrypt = require('bcryptjs');

async function generateHash(password) {
  try {
    const saltRounds = 12;

    // Generate bcrypt hash
    const hash = await bcrypt.hash(password, saltRounds);

    console.log('Password:', password);
    console.log('Bcrypt Hash:', hash);
  } catch (error) {
    console.error('Error generating hash:', error);
  }
}

// Example
generateHash('Test@123');