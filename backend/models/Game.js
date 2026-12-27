import mongoose from 'mongoose';

const gameSchema = new mongoose.Schema({
    player1: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    player2: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    winner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    score: {
        type: Number,
        required: true
    },
    duration: {
        type: Number,
        default: 0
    },
    date: {
        type: Date,
        default: Date.now
    },
    isMultiplayer: {
        type: Boolean,
        default: false
    },
    // Режим одиночной партии
    mode: {
        type: String,
        enum: ['classic', 'place'],
        default: 'classic'
    }
});

export default mongoose.model('Game', gameSchema);
