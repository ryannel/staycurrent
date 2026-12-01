// Java's String.hashCode: two different strings, one 32-bit number.
public class HashCode {
  public static void main(String[] args) {
    for (String s : new String[] {"Aa", "BB", "AaAa", "BBBB", "AaBB"}) System.out.println(s + " " + s.hashCode());
  }
}
