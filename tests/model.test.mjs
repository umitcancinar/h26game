import assert from 'node:assert/strict'
import test from 'node:test'
import { advance, decide, makeRun, replayDecision, resumeRun, scoreRun, stoppingEstimate } from '../src/model.ts'

const idle = { gas: false, brake: false, steer: 0 }

function until(run, phase, controls = idle, assisted = false) {
  for (let i = 0; i < 3600 && run.phase !== phase; i++) {
    advance(run, 1 / 60, controls, assisted)
  }
  assert.equal(run.phase, phase)
}

test('students board, then manual and assisted controls can reach the crossing', () => {
  for (const assisted of [false, true]) {
    const run = makeRun()
    until(run, 'drive')
    assert.equal(run.boarded, 4)
    advance(run, 1, idle)
    assert.equal(run.speed, 0)
    until(run, 'decision', { ...idle, gas: !assisted }, assisted)
    assert.equal(run.speed, 0)
    assert.equal(run.z, 0)
    assert.equal(run.checkpoints, 2)
  }
})

test('disabled protection causes an impact and the same checkpoint can be replayed safely', () => {
  const run = makeRun()
  until(run, 'decision', idle, true)
  decide(run, false)
  until(run, 'impact')
  until(run, 'crashed')
  assert.equal(run.slide, 1)
  replayDecision(run)
  assert.equal(run.hemzkom, null)
  assert.equal(run.slide, 0)
  assert.equal(run.boarded, 4)
  decide(run, true)
  until(run, 'stopped')
  assert.ok(run.trainX < -18)
  assert.equal(run.trainSpeed, 0)
  resumeRun(run)
  until(run, 'arrived', idle, true)
  assert.equal(run.checkpoints, 3)
  assert.ok(scoreRun(run) > 800)
})

test('braking and steering affect the bus without leaving the road', () => {
  const run = makeRun()
  until(run, 'drive')
  for (let i = 0; i < 180; i++) {
    advance(run, 1 / 60, { gas: true, steer: 1, brake: false })
  }
  assert.equal(run.x, 3.65)
  assert.ok(run.speed > 10)
  assert.ok(run.comfort < 100)
  for (let i = 0; i < 180; i++) {
    advance(run, 1 / 60, { gas: false, steer: 0, brake: true })
  }
  assert.equal(run.speed, 0)
})

test('the trained model confirms occupancy after six seconds and braking follows the LoRa alert', () => {
  const run = makeRun()
  until(run, 'decision', idle, true)
  decide(run, true)
  advance(run, 5.99, idle)
  assert.equal(run.receivedAt, null)
  assert.equal(run.braking, false)
  advance(run, 0.01, idle)
  assert.equal(run.receivedAt, 6)
  assert.equal(run.confirmationElapsed, 6)
  assert.equal(run.braking, false)
  advance(run, 1.2, idle)
  assert.equal(run.braking, true)
  replayDecision(run)
  decide(run, true)
  advance(run, 4, idle)
  run.z = -25
  advance(run, 1, idle)
  run.z = 0
  advance(run, 3, idle)
  assert.equal(run.receivedAt, null)
  assert.equal(run.confirmationElapsed, 3)
})

test('an unprotected approach shows yellow, orange and red and sends no alert', () => {
  const run = makeRun()
  until(run, 'decision', idle, true)
  decide(run, false)
  assert.equal(stoppingEstimate(run).level, 'approach')
  advance(run, 4, idle)
  assert.equal(stoppingEstimate(run).level, 'caution')
  advance(run, 4, idle)
  assert.equal(stoppingEstimate(run).level, 'critical')
  assert.equal(run.receivedAt, null)
})
