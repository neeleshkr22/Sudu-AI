const express = require('express');
const { httpError } = require('../lib/httpError');
const { listOrders, createOrder, updateOrderStatus } = require('../services/orderService');

function parseId(raw) {
  if (!/^\d+$/.test(String(raw))) return null;
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id < 1) return null;
  return id;
}

function createOrderRouter(db) {
  const router = express.Router();

  router.get('/', (req, res, next) => {
    try {
      res.json(listOrders(db, req.query));
    } catch (error) {
      next(error);
    }
  });

  router.post('/', (req, res, next) => {
    try {
      const order = createOrder(db, req.body);
      res.status(201).json(order);
    } catch (error) {
      next(error);
    }
  });

  router.patch('/:id', (req, res, next) => {
    try {
      const id = parseId(req.params.id);
      if (!id) throw httpError(400, 'Order id must be a positive whole number.');
      const order = updateOrderStatus(db, id, req.body);
      res.json(order);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = { createOrderRouter };
