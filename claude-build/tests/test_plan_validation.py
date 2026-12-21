import unittest

from plan_validation import validate_plan


def plan(*rooms):
    return {"name": "Test flat", "rooms": list(rooms)}


def room(name, x, z, w, d, openings=None):
    value = {"name": name, "x": x, "z": z, "w": w, "d": d}
    if openings is not None:
        value["openings"] = openings
    return value


class PlanValidationTests(unittest.TestCase):
    def test_accepts_adjacent_rooms(self):
        p = plan(room("Living", 0, 0, 4, 4), room("Kitchen", 4, 0, 3, 4))
        self.assertIs(validate_plan(p), p)

    def test_rejects_empty_rooms(self):
        with self.assertRaisesRegex(ValueError, "non-empty"):
            validate_plan(plan())

    def test_rejects_non_object_room(self):
        with self.assertRaisesRegex(ValueError, "object"):
            validate_plan({"rooms": ["not a room"]})

    def test_rejects_boolean_coordinate(self):
        with self.assertRaisesRegex(ValueError, "must be a number"):
            validate_plan(plan(room("Living", True, 0, 4, 4)))

    def test_rejects_infinite_coordinate(self):
        with self.assertRaisesRegex(ValueError, "finite"):
            validate_plan(plan(room("Living", float("inf"), 0, 4, 4)))

    def test_rejects_zero_dimension(self):
        with self.assertRaisesRegex(ValueError, "positive"):
            validate_plan(plan(room("Living", 0, 0, 0, 4)))

    def test_rejects_overlapping_rooms(self):
        p = plan(room("A", 0, 0, 4, 4), room("B", 3, 1, 4, 4))
        with self.assertRaisesRegex(ValueError, "overlaps"):
            validate_plan(p)

    def test_rejects_opening_outside_wall(self):
        opening = {"side": "N", "at": 3.5, "w": 1, "type": "door"}
        with self.assertRaisesRegex(ValueError, "outside"):
            validate_plan(plan(room("Living", 0, 0, 4, 4, [opening])))

    def test_rejects_unknown_opening_type(self):
        opening = {"side": "N", "at": 1, "w": 1, "type": "garage"}
        with self.assertRaisesRegex(ValueError, "type"):
            validate_plan(plan(room("Living", 0, 0, 4, 4, [opening])))

    def test_rejects_invalid_opening_side(self):
        opening = {"side": "TOP", "at": 1, "w": 1, "type": "door"}
        with self.assertRaisesRegex(ValueError, "side"):
            validate_plan(plan(room("Living", 0, 0, 4, 4, [opening])))


if __name__ == "__main__":
    unittest.main()
