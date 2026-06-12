const { ObjectId } = require('mongodb');
const { getCollection } = require('../config/db');

const COLLECTION = 'users';

const usersCollection = () => getCollection(COLLECTION);

const mapUser = (doc) =>
  doc
    ? {
        id: doc._id.toString(),
        name: doc.name,
        email: doc.email,
        created_at: doc.created_at
      }
    : null;

// MongoDB _id values are ObjectIds; reject anything that can't be one with a 400.
const toObjectId = (id) => {
  if (!ObjectId.isValid(id)) {
    const error = new Error('Invalid user id.');
    error.status = 400;
    throw error;
  }
  return new ObjectId(id);
};

const createUser = async ({ name, email }) => {
  const doc = { name, email, created_at: new Date() };
  const result = await usersCollection().insertOne(doc);
  return mapUser({ _id: result.insertedId, ...doc });
};

const getUsers = async () => {
  const docs = await usersCollection().find().sort({ created_at: -1 }).toArray();
  return docs.map(mapUser);
};

const getUserById = async (id) => {
  const doc = await usersCollection().findOne({ _id: toObjectId(id) });
  return mapUser(doc);
};

const updateUser = async (id, { name, email }) => {
  const updates = {};

  if (typeof name === 'string') {
    updates.name = name;
  }

  if (typeof email === 'string') {
    updates.email = email;
  }

  if (!Object.keys(updates).length) {
    const error = new Error('Provide at least one field to update.');
    error.status = 400;
    throw error;
  }

  // Driver v6 returns the document directly when returnDocument is set.
  const doc = await usersCollection().findOneAndUpdate(
    { _id: toObjectId(id) },
    { $set: updates },
    { returnDocument: 'after' }
  );

  return mapUser(doc);
};

const deleteUser = async (id) => {
  const result = await usersCollection().deleteOne({ _id: toObjectId(id) });
  return result.deletedCount > 0;
};

module.exports = {
  createUser,
  getUsers,
  getUserById,
  updateUser,
  deleteUser
};
