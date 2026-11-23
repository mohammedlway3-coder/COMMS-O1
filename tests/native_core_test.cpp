#include "../native/core.hpp"
#include <cassert>
#include <iostream>
int main(){assert(comms::validatePayloadSize(0));assert(comms::validatePayloadSize(1));assert(comms::validatePayloadSize(comms::kMaxPayload));assert(!comms::validatePayloadSize(comms::kMaxPayload+1));assert(comms::version().find("COMMS-O1")!=std::string::npos);std::cout<<"native core tests passed\\n";}
