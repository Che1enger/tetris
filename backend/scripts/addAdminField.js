import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';

dotenv.config();

const updateUsers = async () => {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB');

        // First, add isAdmin field to all users and set it to false
        await User.updateMany({}, { $set: { isAdmin: false } });
        console.log('Added isAdmin field to all users');

        // Make a specific user admin (replace with the username you want to make admin)
        const adminUser = await User.findOne({ username: '123' });
        if (adminUser) {
            adminUser.isAdmin = true;
            await adminUser.save();
            console.log('Successfully made 123 an admin');
        } else {
            console.log('Admin user not found');
        }

        console.log('Database update completed');
        process.exit(0);
    } catch (error) {
        console.error('Error updating database:', error);
        process.exit(1);
    }
};

updateUsers(); 