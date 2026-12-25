import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },
    seq: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    versionKey: false,
  }
);

/**
 * Generates sequential, race-condition-safe identifiers such as INC-0001
 * using MongoDB's atomic findOneAndUpdate + $inc operation.
 */
counterSchema.statics.getNextSequence = async function getNextSequence(name) {
  const doc = await this.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return doc.seq;
};

export const Counter = mongoose.model('Counter', counterSchema);
