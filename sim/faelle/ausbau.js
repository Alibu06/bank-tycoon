'use strict';
// Fälle aus Personal und Ausbau
const PE = require('../personal.js');
const KO = require('../konzern.js');
module.exports = [PE.interviewFall, PE.urlaubFall, KO.hvFall, KO.amlPflicht];
